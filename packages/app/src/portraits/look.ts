/**
 * Which critters a page draws. The sculpted look is the default. ?critters=garden keeps the painted view. A page opened with
 * ?critters=1 draws version 1, as production did before; the development server also keeps the October inked
 * drawing at ?critters=2. The look is chosen per page and never changes a saved identity.
 */
export type CritterLook = "garden" | "spirits" | "inked" | "baseline";
export function critterLook(development: boolean, search: string): CritterLook {
  const asked = new URLSearchParams(search).get("critters");
  if (asked === "garden") return "garden";
  if (asked === "1") return "baseline";
  if (development && asked === "2") return "inked";
  return "spirits";
}
