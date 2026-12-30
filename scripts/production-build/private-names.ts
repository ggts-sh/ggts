/**
 * Find the property names that only one package uses, and shorten them.
 *
 * A minifier shortens variables but not properties, because it cannot know who
 * reads them. The type checker can: a name is private when no exported type of the
 * package shows it, no other library declares it, and no code uses it as a string.
 * The decision is per name, not per type, so one public use keeps a name in every
 * object that has it.
 */
import path from "node:path";

import ts from "typescript-api";

import { type AstNode, type Edit, isNode, walk } from "./ast";

/** Shorter names give no gain after compression. */
const MIN_LENGTH = 4;
const LISTS_KEYS: ReadonlySet<string> = new Set([
  "Object.keys",
  "Object.entries",
  "Object.getOwnPropertyNames",
  "Object.hasOwn",
  "JSON.stringify",
  "Reflect.ownKeys",
]);

/**
 * @param packageDir Folder with `tsconfig.json`, `src`, and the built `dist`.
 * @param entries Declaration files that the export map serves.
 */
export function findPrivateNames(packageDir: string, entries: readonly string[]): Set<string> {
  const { config } = ts.readConfigFile(path.join(packageDir, "tsconfig.json"), (file) =>
    ts.sys.readFile(file),
  ) as { config: unknown };
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, packageDir);
  const options: ts.CompilerOptions = { ...parsed.options, composite: false, noEmit: true };
  // Both programs read the same library files, so they share the parsed files.
  const host = ts.createCompilerHost(options);
  const files = new Map<string, ts.SourceFile | undefined>();
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (file, target) => {
    if (!files.has(file)) files.set(file, read(file, target));
    return files.get(file);
  };
  const kept = exportedNames(
    ts.createProgram(entries, options, host),
    path.join(packageDir, "dist"),
  );

  const program = ts.createProgram(parsed.fileNames, options, host);
  // The checker also sets the parent of each node, which `memberName` reads.
  const checker = program.getTypeChecker();
  const source = path.join(packageDir, "src") + path.sep;
  const isOwn = (file: ts.SourceFile): boolean => path.normalize(file.fileName).startsWith(source);
  const declared = new Set<string>();
  for (const file of program.getSourceFiles()) {
    const target = isOwn(file) ? declared : kept;
    visit(file, (node) => {
      if (ts.isStringLiteralLike(node)) kept.add(node.text);
      const name = memberName(node);
      if (name !== undefined) target.add(name);
    });
  }
  const names = new Set(
    [...declared].filter((name) => name.length >= MIN_LENGTH && !kept.has(name)),
  );
  const keepStringKeys = stringKeyVisitor(checker, isOwn, names);
  for (const file of program.getSourceFiles()) {
    if (isOwn(file)) visit(file, keepStringKeys);
  }
  return names;
}

function visit(node: ts.Node, see: (node: ts.Node) => void): void {
  see(node);
  node.forEachChild((child) => {
    visit(child, see);
  });
}

/** The name that a declaration gives to a property or method. */
function memberName(node: ts.Node): string | undefined {
  const isMember =
    ts.isPropertySignature(node) ||
    ts.isPropertyDeclaration(node) ||
    ts.isMethodSignature(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isAccessor(node) ||
    ts.isPropertyAssignment(node) ||
    ts.isShorthandPropertyAssignment(node) ||
    ts.isEnumMember(node) ||
    (ts.isParameter(node) && ts.isParameterPropertyDeclaration(node, node.parent));
  return isMember && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
    ? node.name.text
    : undefined;
}

/** Every property name and string that the exported types show. */
function exportedNames(program: ts.Program, dist: string): Set<string> {
  const checker = program.getTypeChecker();
  const names = new Set<string>();
  const seen = new Set<ts.Symbol>();
  const queue: ts.Declaration[] = [];
  const add = (symbol: ts.Symbol | undefined): void => {
    if (symbol === undefined) return;
    const target =
      (symbol.flags & ts.SymbolFlags.Alias) === 0 ? symbol : checker.getAliasedSymbol(symbol);
    if (seen.has(target)) return;
    seen.add(target);
    for (const declaration of target.declarations ?? []) {
      // The caller keeps every name that another library declares.
      if (path.normalize(declaration.getSourceFile().fileName).startsWith(dist)) {
        queue.push(declaration);
      }
    }
  };
  for (const file of program.getRootFileNames()) {
    const module = checker.getSymbolAtLocation(program.getSourceFile(file)!);
    if (module === undefined) throw new Error(`${file} exports nothing.`);
    for (const symbol of checker.getExportsOfModule(module)) add(symbol);
  }
  for (const declaration of queue) {
    visit(declaration, (node) => {
      if (ts.isTypeReferenceNode(node)) add(checker.getSymbolAtLocation(node.typeName));
      if (ts.isExpressionWithTypeArguments(node)) add(checker.getSymbolAtLocation(node.expression));
      if (ts.isTypeQueryNode(node)) add(checker.getSymbolAtLocation(node.exprName));
      if (ts.isImportTypeNode(node) && node.qualifier !== undefined) {
        add(checker.getSymbolAtLocation(node.qualifier));
      }
      if (ts.isStringLiteralLike(node)) names.add(node.text);
      const name = memberName(node);
      if (name !== undefined) names.add(name);
    });
  }
  return names;
}

/**
 * A visitor that removes from `names` each property name that a node can turn into
 * a string, or can find by a string.
 */
function stringKeyVisitor(
  checker: ts.TypeChecker,
  isOwn: (file: ts.SourceFile) => boolean,
  names: Set<string>,
): (node: ts.Node) => void {
  const seen = new Set<ts.Type>();

  /** Remove the property names of a type and of the types inside it. */
  const removeMembers = (type: ts.Type): void => {
    if (seen.has(type)) return;
    seen.add(type);
    if (type.isUnionOrIntersection()) {
      for (const part of type.types) removeMembers(part);
      return;
    }
    const base = checker.getBaseConstraintOfType(type) ?? type;
    if ((base.flags & ts.TypeFlags.Object) === 0) return;
    // `Readonly<T>` is a type of the language, but its names are those of `T`.
    for (const argument of [
      ...checker.getTypeArguments(base as ts.TypeReference),
      ...(base.aliasTypeArguments ?? []),
    ]) {
      removeMembers(argument);
    }
    // The names of a type from another library stay in any case.
    const owner = (base.aliasSymbol ?? base.getSymbol())?.declarations?.[0];
    if (owner !== undefined && !isOwn(owner.getSourceFile())) return;
    for (const property of base.getProperties()) {
      names.delete(property.name);
      removeMembers(checker.getTypeOfSymbol(property));
    }
  };

  /** Remove the strings of a key type. False when the type also permits other strings. */
  const removeStrings = (type: ts.Type): boolean => {
    const base = checker.getBaseConstraintOfType(type) ?? type;
    let closed = true;
    for (const part of base.isUnion() ? base.types : [base]) {
      if (part.isStringLiteral()) names.delete(part.value);
      else if ((part.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.ESSymbolLike)) === 0) {
        closed = false;
      }
    }
    return closed;
  };

  /** True for `Record<string, …>`, `any`, and `unknown`: the reader can list the keys. */
  const isOpen = (type: ts.Type): boolean =>
    (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0 ||
    (type.isUnion()
      ? type.types.some((part) => isOpen(part))
      : checker.getIndexTypeOfType(type, ts.IndexKind.String) !== undefined);

  /** An object that goes into an open type: an argument, a value, or a cast. */
  const removeOpened = (value: ts.Expression): void => {
    const cast = value.parent;
    const target =
      ts.isAsExpression(cast) || ts.isSatisfiesExpression(cast)
        ? checker.getTypeFromTypeNode(cast.type)
        : checker.getContextualType(value);
    if (target === undefined || !isOpen(target)) return;
    let source = value;
    while (ts.isAsExpression(source) || ts.isParenthesizedExpression(source)) {
      source = source.expression;
    }
    removeMembers(checker.getTypeAtLocation(source));
  };

  return (node) => {
    if (ts.isElementAccessExpression(node)) {
      if (!removeStrings(checker.getTypeAtLocation(node.argumentExpression))) {
        removeMembers(checker.getTypeAtLocation(node.expression));
      }
    } else if (ts.isComputedPropertyName(node)) {
      removeStrings(checker.getTypeAtLocation(node.expression));
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InKeyword) {
      removeStrings(checker.getTypeAtLocation(node.left));
    } else if (ts.isForInStatement(node)) {
      removeMembers(checker.getTypeAtLocation(node.expression));
    } else if (ts.isCallExpression(node) && LISTS_KEYS.has(node.expression.getText())) {
      for (const argument of node.arguments) removeMembers(checker.getTypeAtLocation(argument));
    }
    if (ts.isExpression(node) && canHoldObject(node)) removeOpened(node);
  };
}

/** Expressions whose value can go into another variable, argument, or type. */
const canHoldObject = (node: ts.Expression): boolean =>
  ts.isObjectLiteralExpression(node) ||
  ts.isIdentifier(node) ||
  ts.isPropertyAccessExpression(node) ||
  ts.isElementAccessExpression(node) ||
  ts.isCallExpression(node) ||
  ts.isAsExpression(node);

/** Property positions of a syntax tree: `a.name`, `{ name: 1 }`, `class { name }`. */
function propertyNames(program: AstNode): { node: AstNode; shorthand: boolean }[] {
  const found: { node: AstNode; shorthand: boolean }[] = [];
  walk(program, (node) => {
    const isAccess = node.type === "MemberExpression";
    if (!isAccess && !/^(?:Property|MethodDefinition|PropertyDefinition)$/.test(node.type)) return;
    const name = isAccess ? node["property"] : node["key"];
    if (node["computed"] === true || !isNode(name) || name.type !== "Identifier") return;
    found.push({ node: name, shorthand: node["shorthand"] === true });
  });
  return found;
}

/** Add the number of uses of each property name in a module. */
export function countPropertyNames(program: AstNode, uses: Map<string, number>): void {
  for (const { node } of propertyNames(program)) {
    const name = node["name"] as string;
    uses.set(name, (uses.get(name) ?? 0) + 1);
  }
}

/** Map each name to `$a`, `$b`, …, with the shortest for the most used. */
export function shortNames(
  uses: ReadonlyMap<string, number>,
  taken: ReadonlySet<string>,
): Map<string, string> {
  const names = new Map<string, string>();
  const sorted = [...uses].toSorted(([a, m], [b, n]) => n - m || (a < b ? -1 : 1));
  let index = 0;
  for (const [name] of sorted) {
    let short: string;
    do {
      short = "";
      for (let rest = index; rest >= 0; rest = Math.floor(rest / 26) - 1) {
        short = String.fromCodePoint(97 + (rest % 26)) + short;
      }
      short = `$${short}`;
      index += 1;
    } while (taken.has(short));
    names.set(name, short);
  }
  return names;
}

export function renameEdits(program: AstNode, names: ReadonlyMap<string, string>): Edit[] {
  return propertyNames(program).flatMap(({ node, shorthand }) => {
    const short = names.get(node["name"] as string);
    if (short === undefined) return [];
    return shorthand
      ? [{ start: node.start, end: node.start, text: `${short}: ` }]
      : [{ start: node.start, end: node.end, text: short }];
  });
}
