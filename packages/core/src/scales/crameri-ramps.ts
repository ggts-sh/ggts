/**
 * Fabio Crameri Scientific colour maps (continuous suite, v8.0.1).
 *
 * Source: Crameri, F. (2018/2023). Scientific colour maps.
 * Zenodo. https://doi.org/10.5281/zenodo.1243862 (MIT License).
 *
 * Each ramp is 11 stops sampled evenly from the official 256-row RGB
 * table (0–1 floats → #rrggbb). Piecewise-linear sRGB interpolation
 * (rampColor) fills between stops. Cyclic (*O) maps are included; they
 * need wrap out-of-bounds and an explicit period. Categorical (*S) maps
 * live in crameri-categorical.ts.
 *
 * Pure data — resolution falls through here from
 * `resolveSequentialPipelineRange` / `resolveOrdinalPaletteStops` after the
 * viridis-family and ColorBrewer tables. Named tables stay
 * module-private (knip): public consumers resolve via {@link crameriRampStops}.
 */

import { hexStops } from "./hex-stops.js";

/** Packed 11-stop tables keyed by portable scheme name, Zenodo 8.0.1. */
const CRAMERI_RAMPS = {
  acton: "260d403c2c5c4f4775665e8a85648ea86690ca7199d890b3e2b2cfe9d1e7f0eafa",
  bamako: "003b470d43401b4c372e582b47681c637a0a818800a2930dc6ae39e5cb75ffe5ad",
  batlow: "011959103d5f18556230685c577647828231b38e2fe09651fba689fdb9c2faccfa",
  batlowW: "011959103d5f1754622d685e53784c7e8737b1993adaa66bf3b49effdddbfffefe",
  batlowK: "04050a18293d304d5d47605c61704d86833cb7953ce4a15ff9ac92fdbbc5faccfa",
  bilbao: "4c00017122278e3f469e5a55a46f5aa9825eae9663b9ae80c4c0acd6d5d3ffffff",
  buda: "b301b3b3289fb84294bf598cc76f85cd857ed39b79d8b173dec96de7e268ffff66",
  davos: "00054a102a6f234a8c3a679b547d9c6c8e93849e89a4b68ad4dba8f5f5d7fefefe",
  devon: "2c1a4c293265274a7e2f62a04c77c47e8fdda8a5ecc0baf2d5d1f6eae8fbffffff",
  glasgow: "3613384d1924652211743b017357046d702d65845d60988c7eaeb9abc0dcdbd3ff",
  grayC: "0000002121213838384e4e4e6363637777778b8b8ba2a2a2bdbdbddcdcdcffffff",
  hawaii: "8c027391285a9541479859369c75249c961c8fb63c78cb7062dca971ece0b3f2fd",
  imola: "1a33b32345aa2c55a135659842748b54867f6a9d7883b6729fd26bcaec67ffff66",
  lajolla: "19190031220e512d1e7d3b35b34947d9604ee38050e99d53f0bd57f9e384fffecb",
  lapaz: "1a0c64222b7928468b315e994277a25c8ca37c9b9e9fa696cab79df2d7c6fef2f3",
  lipari: "0313261035573c5478615e78806070a56267cf695ee98768e6aa7feacda5fdf5da",
  navia: "03132706315a105185236c91327c89418a80549b7570b369a7d278dde7aefcf4d9",
  naviaW: "04142708345c16558429708f3881884a927f62a7748cc574cbe6a3eff6dbfefefd",
  nuuk: "05598c276184436e82638089859493a1a698b2b293bdbd8acaca83e4e391fefeb2",
  oslo: "0101010d1927122d481a446d2c5d96507bbc7494c992a6c9b2bcccd8dadeffffff",
  tokyo: "1c0e34481e43653a4d6e51517161527470537885557fa35c95cb78c7f0b2effcdd",
  turku: "00000022221f3c3c3256564071704c938c5bb9a06ed8a782efb1a1fdcbc7ffe6e6",
  bam: "65024b9b3881c164a9dd9acbf0d1e8f6f1f0e2edd1adcd89709e4b4076260d4c00",
  berlin: "9eb0ff60a5df3280a620526a112732190c093710005f1f0a964a36ca7b71ffadad",
  broc: "2c1a4c2841743f6b997697b7b3c5d7ebeeecdcdbb8b6b67c81814c505023262600",
  cork: "2c194c2842753d6b986f92b3adc1d4e6edecb7cfb77ba77a4381421956150f2903",
  lisbon: "e6e5ffa0b3d66083ae2a537d132a4217191938352266603d9a9160cfc998ffffd9",
  managua: "ffcf67df9d56c17449a0513e7733395729494c3d735161a15f89c36fb6e281e7ff",
  roma: "7e1700984e14ac7726c1a343d2d484c0eac389dad74db3cf2d88be1e5fac033198",
  tofino: "ded9ff98a8e15777ba304a7b19253d0d161318321a2b5b2f4a8d4b91be74dbe69b",
  vanimo: "ffcdfdd786c8ad539a742e6433172c1a1513232c1440581f62872f8abc53befda5",
  vik: "001261023a7b1164965496b7a7c9daece5e0e1b8a0cd8961b75a26852206590008",
  bukavu: "1a3333214e712f7ab656a6c98ad1cf0140263265137d7732b68f60d6c8b4ededfc",
  fes: "0d0d0d3c3c3c646464888888b7b7b70240264d592388682ebe905fd6c8b4ededfc",
  oleron: "1a2659424f826c79ac99a6d9c4d1f61a4c00535e028c7c31c5a46cf3d4abfdfde6",
  bamO: "4f3043834675ae6d9ed19ec2d9c5cbcecdbba2b18578835b5b5c444b403b4e3042",
  brocO: "372f38373f604c67907894b4adbecdcfd3c5bcbc928f8f5c615f36423c29372f37",
  corkO: "3f3e3a3e425a4d6389738fb0a1b8c7afcbbc90ba9166955e4a6934424c2d3f3e3a",
  romaO: "733957863f389c5d2bb88e3bd3c876cbe1b39bd4cd65adca4e7cb25e4f85723959",
  vikO: "4f1a3d3c3263355c8d5e8db1a4b9c8d5beb3d59c7dba6a458a332065172550193c",
} as const;

type CrameriSchemeName = keyof typeof CRAMERI_RAMPS;

function isCrameriSchemeName(name: string): name is CrameriSchemeName {
  return Object.hasOwn(CRAMERI_RAMPS, name);
}

/** Resolve a Crameri continuous ramp by portable scheme name, or undefined. */
export function crameriRampStops(name: string): readonly string[] | undefined {
  return isCrameriSchemeName(name) ? hexStops(CRAMERI_RAMPS[name]) : undefined;
}
