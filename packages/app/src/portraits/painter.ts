import type { VersionedCritter } from "@critter-crumbs/core";
import type { PortraitOptions } from "./state.js";
import { critterVersion, gardenSpirits, sculpted } from "./version.js";
import { gardenRenderer } from "./garden-registry.js";
import { paintV2, inkedPortraitLook, type PortraitLook } from "./painter-v2.js";
export type { PortraitLook } from "./painter-v2.js";
let classic: typeof import("./index.js").createPortrait | undefined;
export async function preparePortraits() {
  if (import.meta.env.DEV || critterVersion === "1")
    classic = (await import("./index.js")).createPortrait;
  if (sculpted) await import("../spirits/portraits.js");
  else if (gardenSpirits) await import("./garden/install.js");
}
/** Sculpted spirits use paired portraits until a mesh is ready and throughout Simple view. */
export function paintCritter(
  document: Document,
  params: VersionedCritter,
  state: PortraitOptions & { delighted?: boolean },
  look?: PortraitLook
) {
  if (gardenSpirits && params.version === "2")
    return gardenRenderer().paint(document, params, state);
  if (import.meta.env.DEV && critterVersion === "2" && params.version === "2")
    return paintV2(document, params, state, look ?? inkedPortraitLook);
  if (params.version !== "1" || !classic)
    throw new RangeError("The selected build has no painter for this version");
  return classic(document, params, state);
}
