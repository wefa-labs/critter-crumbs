import type { CritterV2 } from "@critter-crumbs/core";
import { gardenDraw, type GardenSpecies } from "../portraits/garden/draw.js";

export type Spirit = GardenSpecies;
type Design = {
  // Face offsets from the fox's bind position, including its eye line.
  face: [number, number];
  colors: [number, number, number, number];
  yaw: number;
  centre: number;
  span: number;
  shadow: number;
};
export const designs: Record<Spirit, Design> = {
  fox: {
    face: [0, 0],
    colors: [0x39170c, 0xc35c27, 0xffc14f, 0xffb844],
    yaw: -18,
    centre: 76,
    span: 888,
    shadow: 1,
  },
  squirrel: {
    face: [-3, 0],
    colors: [0x381a16, 0xa44a26, 0xf8ac52, 0xffca66],
    yaw: -22,
    centre: 102,
    span: 910,
    shadow: 1,
  },
  moth: {
    face: [-22, 0],
    colors: [0x253035, 0x527458, 0xc3cf80, 0xecff87],
    yaw: -12,
    centre: 5,
    span: 1030,
    shadow: 0.74,
  },
  turtle: {
    face: [-177, 155],
    colors: [0x123737, 0x259387, 0x94e9ba, 0x9fffe4],
    yaw: -32,
    centre: 46,
    span: 832,
    shadow: 1.22,
  },
  koi: {
    face: [-78, 19],
    colors: [0x27416c, 0x4caac1, 0xb9f6ef, 0xbeffff],
    yaw: -28,
    centre: 115,
    span: 965,
    shadow: 0.88,
  },
  phoenix: {
    face: [-14, 0],
    colors: [0x520f2b, 0xd93d26, 0xffb02f, 0xffce55],
    yaw: -14,
    centre: 16,
    span: 896,
    shadow: 0.82,
  },
  lemur: {
    face: [12, 34],
    colors: [0x31264c, 0x7365a2, 0xbfcdf6, 0xc6f5ff],
    yaw: -14,
    centre: 13,
    span: 956,
    shadow: 0.89,
  },
  lamb: {
    face: [-45, 88],
    colors: [0x372741, 0x866282, 0xe2b1be, 0xdbf0ff],
    yaw: -21,
    centre: 8,
    span: 834,
    shadow: 1,
  },
};
/** World-space centre of the portrait camera, shared by the mesh and its face crop. */
export function cameraHeight(species: Spirit) {
  return species === "turtle" ? 285 : species === "lamb" ? 343 : species === "koi" ? 360 : 400;
}

export const speciesId = {
  fox: 0,
  squirrel: 1,
  moth: 2,
  turtle: 3,
  koi: 4,
  phoenix: 5,
  lemur: 6,
  lamb: 7,
} as const;

export const artVersion = 2;
export type Pattern = { species: Spirit; coat: number; mark: number };
export const patterns = (species: Spirit): Pattern[] =>
  Array.from({ length: 12 }, (_, n) => ({
    species,
    coat: Math.floor(n / 3),
    mark: n % 3,
  }));

/** Keep the existing species, palette and blaze draws. No further random draws or order-dependent assignments. */
export function appearanceFor(params: CritterV2) {
  const { species, u } = gardenDraw(params);
  return {
    species,
    coat: Math.floor(4 * u[14]!),
    mark: Math.floor(3 * u[2]!),
    width: 0.924 + 0.121 * u[1]!,
    height: 0.921 + 0.121 * u[0]!,
    phase: params.idlePhase,
  };
}
export function portraitPath({ species, coat, mark }: Pattern) {
  return `/scenes/spirits/${artVersion}/${species}-${coat}${mark}.webp`;
}
export const foot = 140 / 150;
export const opticalScale = 1.05;
export function shadowFromBottom(id: Spirit) {
  return 0.5 - (cameraHeight(id) - 12) / designs[id].span;
}
