/**
 * Fabio Crameri Scientific colour maps — categorical (*S) 10-colour prefixes.
 *
 * Source: Crameri, F. (2018/2023). Scientific colour maps.
 * Zenodo. https://doi.org/10.5281/zenodo.1243862 (MIT License).
 *
 * Each table is the first 10 colours of the official 100-colour *S file
 * (v8.0.1). That prefix is the greedy max-contrast 10-class set. Do not
 * even-sample the continuous ramp. Public consumers resolve via
 * {@link crameriCategoricalStops}.
 */
import { hexStops } from "./hex-stops.js";

const CRAMERI_CATEGORICAL = {
  actonS: /* @__PURE__ */ hexStops("2e214de6e6f0c36d9ad4a6c4775a86503e6ad58cb1dac5d99e6592dfd5e4"),
  bamakoS: /* @__PURE__ */ hexStops("00404cffe599607d15b9a5252b5a34e3c961154c41878e03426a260b4647"),
  batlowS: /* @__PURE__ */ hexStops("011959faccfa828231226061f19d6b4d734d114360fdb4b4c09036175262"),
  batlowWS: /* @__PURE__ */ hexStops(
    "fffefe0119597c8738e7ab84205f61bd9d44fed1cd1143604974510d315d",
  ),
  batlowKS: /* @__PURE__ */ hexStops(
    "04050afdc0d6787c4139555fe5a1601b2f45af933a546955faae9a111a27",
  ),
  bilbaoS: /* @__PURE__ */ hexStops("f8f8f84d0001a98565c0baa2924946a16959b3a279722625d3d2cd9c5a51"),
  budaS: /* @__PURE__ */ hexStops("b301b3ffff66cd857ebc4e90dcbe70d4a177b32f9cc56a87e4dc69b73f95"),
  davosS: /* @__PURE__ */ hexStops("00054afdfdf4688b942d5895b2c08f4b769d13307587a089e8ebc0081c61"),
  devonS: /* @__PURE__ */ hexStops("2c1a4cf8f8fe778bda28568cc6c1f3aba6ed29376a3e6fb8dfdcf83063a2"),
  glasgowS: /* @__PURE__ */ hexStops(
    "361338dbd3ff6d702d702d0669a3a5521b20a0bbd3745101638a6a84b0be",
  ),
  grayCS: /* @__PURE__ */ hexStops("f9f9f9060606767676b6b6b63c3c3c595959969696232323d7d7d7676767"),
  hawaiiS: /* @__PURE__ */ hexStops("8c0273b3f2fd9c951c6cd48c974e3e66e8d38abc48922e559b6f28953e49"),
  imolaS: /* @__PURE__ */ hexStops("1a33b3ffff6653857f91c36f305e9d2549a870a377bde6673e708fddf466"),
  lajollaS: /* @__PURE__ */ hexStops(
    "ffffcc1a1a01de764f7f3b34f2c360492a1bb84f47fbe992e99b53633328",
  ),
  lapazS: /* @__PURE__ */ hexStops("1a0c64fef2f35c8ca32d5393b5ad963d71a024327e869e9bebcfbbd2bba2"),
  lipariS: /* @__PURE__ */ hexStops("031326fdf5daa36267e99973525b7ad86e5e183e61e7c398775f73f0dbb7"),
  naviaS: /* @__PURE__ */ hexStops("031327fcf4d9418a801b608f87c269073966d1e39f2f798b59a072eaedbf"),
  nuukS: /* @__PURE__ */ hexStops("05598cfefeb2a1a698537785c3c2852d6483dcdb8a7d8f91b5b591eeee9c"),
  osloS: /* @__PURE__ */ hexStops("030609f9f9f94e7abb9fafc9163a5d7a98cac9cdd426578c0e1f31658ac7"),
  tokyoS: /* @__PURE__ */ hexStops("1a0e34fefed890878676466ca1c69995a58e89697d4b2350d0efb892968a"),
  turkuS: /* @__PURE__ */ hexStops("070707ffe6e6948d5be5aa904d4c3b6d6c4ac3a374fbc3bd2b2b263c3c32"),
} as const;

/** Official v8.0.1 *S tables keyed by portable scheme name. */
export const CRAMERI_CATEGORICAL_SCHEMES = CRAMERI_CATEGORICAL;

type CrameriCategoricalName = keyof typeof CRAMERI_CATEGORICAL;

function isCrameriCategoricalName(name: string): name is CrameriCategoricalName {
  return Object.hasOwn(CRAMERI_CATEGORICAL, name);
}

/** Resolve a Crameri categorical *S palette, or undefined. */
export function crameriCategoricalStops(name: string): readonly string[] | undefined {
  return isCrameriCategoricalName(name) ? CRAMERI_CATEGORICAL[name] : undefined;
}

/** Official v8.0.1 *S names that ship a 10-class categorical table. */
export const CRAMERI_CATEGORICAL_SCHEME_NAMES = [
  "actonS",
  "bamakoS",
  "batlowS",
  "batlowWS",
  "batlowKS",
  "bilbaoS",
  "budaS",
  "davosS",
  "devonS",
  "glasgowS",
  "grayCS",
  "hawaiiS",
  "imolaS",
  "lajollaS",
  "lapazS",
  "lipariS",
  "naviaS",
  "nuukS",
  "osloS",
  "tokyoS",
  "turkuS",
] as const;
