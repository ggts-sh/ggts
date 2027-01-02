/**
 * Packed consumer compatibility harness — pack publishable packages, write a
 * clean SvelteKit fixture, install, check, and build.
 *
 * Command planning: consumer-compat-plan.ts. Fixtures: consumer-compat-fixture.ts.
 */
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { spawn, spawnSync } from "node:child_process";

import {
  commandInvocation,
  commandPlan,
  packagePackInvocation,
  packageTarballNames,
  publishablePackageDirectories,
  resolveConsumerOptions,
  type CommandStep,
  type PublishablePackageVersions,
} from "./consumer-compat-plan.js";
import { writeReactConsumerFixture } from "./consumer-compat-react-fixture.js";
import { writeInstalledSkillExamples } from "./consumer-compat-skill.js";
import { writeConsumerFixture } from "./consumer-compat-fixture.js";
import { type PackageManager } from "./support-matrix.js";

export {
  commandExecutable,
  commandInvocation,
  commandPlan,
  packagePackInvocation,
  packageTarballNames,
  resolveConsumerOptions,
  type CommandStep,
} from "./consumer-compat-plan.js";
export { fixtureManifest, writeConsumerFixture } from "./consumer-compat-fixture.js";

interface CommandResult {
  readonly status: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly error?: Error;
  readonly stdout: string;
  readonly stderr: string;
}

export function formatCommandFailure(
  label: string,
  invocation: { readonly command: string; readonly args: readonly string[] },
  result: {
    readonly status: number | null;
    readonly signal?: NodeJS.Signals | null;
    readonly error?: Error;
  },
): string {
  const details: string[] = [];
  if (result.error !== undefined) {
    const code =
      "code" in result.error &&
      (typeof result.error.code === "string" || typeof result.error.code === "number")
        ? String(result.error.code)
        : undefined;
    details.push(
      code === undefined
        ? `error: ${result.error.message}`
        : `error ${code}: ${result.error.message}`,
    );
  }
  details.push(`exit ${String(result.status)}`);
  if (result.signal !== undefined && result.signal !== null) {
    details.push(`signal ${result.signal}`);
  }
  return `${label} failed (${details.join(", ")}) for ${invocation.command} ${JSON.stringify(invocation.args)}`;
}

function assertCommandSucceeded(
  label: string,
  invocation: { readonly command: string; readonly args: readonly string[] },
  result: {
    readonly status: number | null;
    readonly signal?: NodeJS.Signals | null;
    readonly error?: Error;
  },
): void {
  if (result.error === undefined && result.status === 0) return;
  const message = formatCommandFailure(label, invocation, result);
  throw new Error(message, result.error === undefined ? undefined : { cause: result.error });
}

function runCommand(
  command: string,
  args: readonly string[],
  cwd: string,
  input: string | undefined,
): Promise<CommandResult> {
  return new Promise((resolveResult) => {
    const child = spawn(command, args, {
      cwd,
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
      shell: false,
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      resolveResult({ status: null, signal: null, error, stdout, stderr });
    });
    child.on("close", (status, signal) => {
      resolveResult({ status, signal, stdout, stderr });
    });
    child.stdin?.end(input);
  });
}

/** Run one step, then print its output together, because two consumers run at the same time. */
async function run(consumer: string, step: CommandStep, cwd: string, root: string): Promise<void> {
  const invocation = commandInvocation(step.command, step.args, root);
  const result = await runCommand(invocation.command, invocation.args, cwd, step.input);
  console.log(`consumer-compat (${consumer}): ${step.label}`);
  if (result.stdout && step.expect === undefined) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  assertCommandSucceeded(`${consumer}: ${step.label}`, invocation, result);
  if (step.expect !== undefined && !result.stdout.includes(step.expect)) {
    throw new Error(
      `${consumer}: ${step.label} output did not include ${JSON.stringify(step.expect)}`,
    );
  }
  if (step.expect !== undefined) {
    console.log(`consumer-compat (${consumer}): ${step.label} output verified`);
  }
}

function verifyPackageManagerVersion(
  packageManager: PackageManager,
  expectedVersion: string | undefined,
  cwd: string,
  root: string,
): void {
  const invocation = commandInvocation(packageManager, ["--version"], root);
  const result = spawnSync(invocation.command, invocation.args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  if (result.stderr) process.stderr.write(result.stderr);
  assertCommandSucceeded(`${packageManager} version check`, invocation, result);
  const actualVersion = result.stdout.trim();
  if (
    expectedVersion !== undefined &&
    expectedVersion !== "bundled with Node" &&
    actualVersion !== expectedVersion
  ) {
    throw new Error(`${packageManager} version ${actualVersion} did not match ${expectedVersion}`);
  }
  console.log(`consumer-compat: ${packageManager} ${actualVersion}`);
}

function packageVersion(root: string, packageDirectory: string): string {
  const manifest = JSON.parse(
    readFileSync(join(root, "packages", packageDirectory, "package.json"), "utf8"),
  ) as { version: string };
  return manifest.version;
}

function pack(root: string, artifacts: string): string[] {
  const versions: PublishablePackageVersions = {
    spec: packageVersion(root, "spec"),
    core: packageVersion(root, "core"),
    compose: packageVersion(root, "compose"),
    svelte: packageVersion(root, "svelte"),
    react: packageVersion(root, "react"),
    skill: packageVersion(root, "skill"),
    cli: packageVersion(root, "cli"),
  };
  for (const packageDirectory of publishablePackageDirectories) {
    const invocation = packagePackInvocation(artifacts);
    const result = spawnSync(invocation.command, invocation.args, {
      cwd: join(root, "packages", packageDirectory),
      stdio: "inherit",
      shell: false,
    });
    assertCommandSucceeded(`packing packages/${packageDirectory}`, invocation, result);
  }
  const tarballs = packageTarballNames(versions).map((name) => join(artifacts, name));
  for (const tarball of tarballs) {
    if (!existsSync(tarball)) throw new Error(`expected packed artifact ${basename(tarball)}`);
  }
  return tarballs;
}

async function main(): Promise<void> {
  const { packageManager, svelteVersion, reactVersion, packageManagerVersion } =
    resolveConsumerOptions(process.argv.slice(2), process.env);
  if (!["npm", "pnpm", "bun"].includes(packageManager)) {
    throw new Error(`unknown package manager: ${packageManager}`);
  }
  const root = resolve(import.meta.dir, "..");
  // Expand Windows 8.3 short names (e.g. RUNNER~1) so cwd matches Vite's canonical paths.
  const temporaryRoot = realpathSync.native(mkdtempSync(join(tmpdir(), "ggsvelte-compat-")));
  const artifacts = join(temporaryRoot, "packed artifacts");
  const fixture = join(temporaryRoot, "consumer space ü");
  mkdirSync(artifacts, { recursive: true });
  mkdirSync(fixture, { recursive: true });
  try {
    const tarballs = pack(root, artifacts);
    writeConsumerFixture(fixture, svelteVersion, tarballs, packageManager);
    verifyPackageManagerVersion(packageManager, packageManagerVersion, fixture, root);
    const expectedCliPackageVersion = packageVersion(root, "cli");
    const reactFixture = join(temporaryRoot, "react consumer space ü");
    writeReactConsumerFixture(reactFixture, reactVersion, tarballs, packageManager);

    const consume = async (framework: "svelte" | "react", cwd: string): Promise<void> => {
      for (const step of commandPlan(packageManager, expectedCliPackageVersion, framework)) {
        await run(framework, step, cwd, root);
        if (step.label === "install packed consumer") writeInstalledSkillExamples(cwd, framework);
      }
      const version = framework === "svelte" ? svelteVersion : reactVersion;
      console.log(`consumer-compat: PASS (${packageManager}, ${framework} ${version})`);
    };
    // The consumers share only the packed tarballs, so they run at the same time.
    // Wait for both before cleanup, and report each failure.
    const outcomes = await Promise.allSettled([
      consume("svelte", fixture),
      consume("react", reactFixture),
    ]);
    const failures = outcomes.flatMap((outcome) =>
      outcome.status === "rejected" ? [outcome.reason as unknown] : [],
    );
    if (failures.length > 0) throw new AggregateError(failures, failures.map(String).join("\n"));
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
}

if (import.meta.main) await main();
