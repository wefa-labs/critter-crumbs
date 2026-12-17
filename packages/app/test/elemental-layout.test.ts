import { expect, test } from "vitest";
import { composeGame } from "../src/game/composition.js";
import { layoutGame, overlapArea } from "../src/game/layout.js";

test("The upper row stands below the elemental sky without hiding the pile or tags", () => {
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1280, height: 900 },
  ]) {
    const desktop = viewport.width >= 900;
    for (const state of ["scatter", "feast"] as const) {
      const { scene, surface } = composeGame(state, desktop ? "desktop" : "phone");
      const picture = layoutGame({
        scene,
        surface,
        viewport,
        focus: 0,
        issued: 100,
        remaining: 50,
        elemental: true,
        wideStages: true,
        critters: Array.from({ length: 8 }, (_, index) => ({
          name: "Fern " + index,
          own: false,
          count: 2,
          extent: { top: 0.23, left: 0.1, right: 0.9, headY: 0.45, headRadius: 0.18 },
        })),
      });
      const floor = picture.scene.height - picture.dock.height;
      for (const slot of picture.slots) {
        expect(slot.foot.y).toBeGreaterThanOrEqual(floor * (desktop ? 0.38 : 0.22));
        if (!slot.tag.hidden) expect(overlapArea(slot.tag, picture.heap!)).toBe(0);
      }
    }
  }
});
