import type { FeastClock } from "@critter-crumbs/shared";

export function nightfall(feast: FeastClock, now: number): number {
  if (feast.status !== "open" || now <= feast.gatheringEndsAt) return 0;
  if (now >= feast.scatteringEndsAt) return 1;
  const fade = (feast.scatteringEndsAt - feast.gatheringEndsAt) / 5;
  return Math.max(0, 1 - (feast.scatteringEndsAt - now) / fade);
}
