import type { CritterV2 } from "@critter-crumbs/core";
import type { Element } from "./ink.js";
export type GardenSpecies =
  | "squirrel"
  | "moth"
  | "turtle"
  | "koi"
  | "fox"
  | "phoenix"
  | "lemur"
  | "lamb";
export const SPECIES: Record<Element, readonly [GardenSpecies, GardenSpecies]> = {
  earth: ["squirrel", "moth"],
  water: ["turtle", "koi"],
  fire: ["fox", "phoenix"],
  air: ["lemur", "lamb"],
};
export const SPECIES_NAMES: Record<GardenSpecies, string> = {
  squirrel: "Acorn squirrel",
  moth: "Lichen moth",
  turtle: "Pond turtle",
  koi: "Koi kite",
  fox: "Ember fox",
  phoenix: "Phoenix chick",
  lemur: "Flying lemur",
  lamb: "Cloud lamb",
};
export const FLIERS = new Set<GardenSpecies>(["moth", "koi", "phoenix", "lemur", "lamb"]);
const clamp01 = (x: number) => Math.min(0.999, Math.max(0, x));

/** Sixteen uniform numbers from the version 2 draw: each is one of its continuous draws, rescaled to 0..1. */
export function uniforms(p: CritterV2) {
  return [
    (p.bodyHeight - 0.85) / 0.4,
    (p.bodyWidth - 0.75) / 0.4,
    p.belly / 0.3,
    (p.headSize - 0.5) / 0.22,
    (p.headTilt + 8) / 16,
    (p.earSize - 0.18) / 0.32,
    (p.earSpread - 35) / 40,
    (p.eyeSize - 0.1) / 0.1,
    (p.eyeSpacing - 0.32) / 0.3,
    (p.eyeHeight - 0.45) / 0.17,
    (p.pupilSize - 0.45) / 0.25,
    (p.legLength - 0.15) / 0.2,
    (p.chroma - 0.06) / 0.07,
    (p.lightness - 0.58) / 0.18,
    (p.accentShift - 15) / 30,
    p.idlePhase,
  ].map(clamp01);
}
export function gardenDraw(p: CritterV2, finish: "ink" | "painted" = "painted") {
  const u = uniforms(p),
    element = p.element as Element,
    species = SPECIES[element][u[15]! < 0.5 ? 0 : 1];
  // the painted finish draws every head a fifth larger, so faces still read when a wide species is fitted into 40 px
  return {
    element,
    species,
    u,
    seed: Math.floor(u[15]! * 1e9) ^ Math.floor(u[1]! * 1e6),
    finish,
    head: finish === "painted" ? 1.2 : 1,
  };
}
export type GardenDraw = ReturnType<typeof gardenDraw>;
