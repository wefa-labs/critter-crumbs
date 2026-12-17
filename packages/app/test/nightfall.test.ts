import { expect, test } from "vitest";
import { nightfall } from "../src/game/nightfall.js";

test("A burrow fades over the last fifth of Scattering on the feast clock", () => {
  const feast = { status: "open", gatheringEndsAt: 2000, scatteringEndsAt: 12000 } as const;
  expect(nightfall(feast, 1500)).toBe(0);
  expect(nightfall(feast, 10000)).toBe(0);
  expect(nightfall(feast, 11000)).toBeCloseTo(0.5);
  expect(nightfall(feast, 12000)).toBe(1);
  expect(nightfall(feast, 14000)).toBe(1);
  expect(nightfall({ ...feast, status: "cancelled" }, 11000)).toBe(0);
  expect(nightfall({ ...feast, gatheringEndsAt: 11000 }, 11000)).toBe(0);
});
