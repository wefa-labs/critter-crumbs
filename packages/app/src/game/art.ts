// crumbPath is WEFA reserved artwork; the other exports are MIT. See ../../LICENSE.
export const crumbPath = "M-6-3 -1-6.5 5-4 7.5 1 2 6.5 -5.5 4Z";
export const defaultScene = "window";
export const sceneIds = ["window", "dusk", "entrance"];

export const homeLights = { day: "day", night: "night", feast: "feast" } as const;
export type HomeLight = keyof typeof homeLights;
export function homePainting(home: import("@critter-crumbs/shared").BurrowHome, light: HomeLight) {
  const path = `/scenes/homes/${home}-${light}`;
  return {
    portrait: {
      media: "(max-width: 899px) and (max-aspect-ratio: 2/3)",
      srcSet: path + "-phone.webp",
    },
    desktop: path + "-desktop.webp",
  };
}
