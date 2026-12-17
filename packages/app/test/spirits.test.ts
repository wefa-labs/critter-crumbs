import { RENDER_BUDGET } from "@critter-crumbs/shared";
import { emberGeometry } from "../src/three/spirits/model.js";
import { gardenGeometry } from "../src/three/spirits/spirits.js";
import { fixtureFeast } from "../src/dev/game-fixtures.js";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { generate2 } from "@critter-crumbs/core";
import {
  appearanceFor,
  portraitPath,
  patterns,
  designs,
  type Spirit,
} from "../src/spirits/appearance.js";

const address = "0x" + "479".padStart(40, "0");
test("the three fox rerolls from the portrait gallery stay distinct and reproducible", () => {
  const foxes = [0, 1, 2].map((index) => appearanceFor(generate2(address, index)));
  expect(foxes.map((fox) => fox.species)).toEqual(["fox", "fox", "fox"]);
  expect(new Set(foxes.map(portraitPath)).size).toBe(3);
  expect(appearanceFor(generate2(address, 0))).toEqual(foxes[0]);
  expect(appearanceFor(generate2(address, 3)).species).toBe("phoenix");
  expect(portraitPath(foxes[0]!)).toBe("/scenes/spirits/1/fox-02.webp");
});

test("each of the 96 coats has one paired WebP, with both eye states at the same size", () => {
  const paths = (Object.keys(designs) as Spirit[]).flatMap((id) => patterns(id)).map(portraitPath);
  expect(new Set(paths).size).toBe(96);
  for (const path of paths) {
    const file = readFileSync(new URL("../public" + path, import.meta.url));
    expect(file.toString("ascii", 8, 16)).toBe("WEBPVP8X");
    expect(file.readUIntLE(24, 3) + 1).toBe(352);
    expect(file.readUIntLE(27, 3) + 1).toBe(704);
  }
});

test("the art comparison covers every species and every live model fits a ten-critter scene", () => {
  const cast = fixtureFeast(8, "scatter", true).targets.map(
    (t) => appearanceFor(generate2(t.ownerAddress!, 0)).species
  );
  expect(new Set(cast)).toEqual(new Set(Object.keys(designs)));
  for (const id of cast) {
    const geometry = id === "fox" ? emberGeometry() : gardenGeometry(id, false);
    const glows = id === "fox" ? 4 : id === "phoenix" ? 3 : 0;
    const triangles = geometry.index!.count / 3 + 2 + 2 * glows;
    expect(triangles, id).toBeLessThanOrEqual(RENDER_BUDGET.trianglesPerCritter);
    expect(10 * triangles, id).toBeLessThanOrEqual(RENDER_BUDGET.sceneTriangles);
    geometry.dispose();
  }
});
