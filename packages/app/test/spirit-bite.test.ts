import { expect, test } from "vitest";
import { createBite } from "../src/three/spirits/bite.js";

test("a sustained pour keeps the critter chewing between arrivals and tapers after release", () => {
  const sample = createBite(0);
  const pouring = { rate: 20, releasedAt: -1 };
  expect(sample(0, 0, pouring, false).holding).toBe(0);
  for (let tick = 1; tick <= 24; tick++) {
    const pose = sample(tick * 50, tick, pouring, false);
    if (tick >= 7) {
      expect(pose.holding).toBeGreaterThan(0.9);
      expect(pose.chew).toBeGreaterThan(0);
    }
  }
  const released = { ...pouring, releasedAt: 1200 };
  expect(sample(1330, 24, released, false).holding).toBeCloseTo(0.5);
  expect(sample(1460, 24, undefined, false).holding).toBe(0);
});

test("a single bite waits for the crumb, and still critters never bite", () => {
  const sample = createBite(0);
  expect(sample(0, 1, undefined, false).holding).toBe(0);
  expect(sample(340, 1, undefined, false).holding).toBe(1);
  expect(sample(1000, 1, undefined, false).holding).toBe(0);
  expect(sample(1500, 2, { rate: 12, releasedAt: -1 }, true)).toEqual({ holding: 0, chew: 0 });
  expect(sample(2100, 4, { rate: 12, releasedAt: -1 }, true)).toEqual({ holding: 0, chew: 0 });
});
