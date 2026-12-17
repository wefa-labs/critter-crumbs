import { CHEW, DOM_HOP } from "@critter-crumbs/shared";

function ease(elapsed: number, duration: number) {
  const t = Math.min(1, Math.max(0, elapsed / duration));
  return t * t * (3 - 2 * t);
}

export function createBite(previous: number) {
  let caught = -Infinity,
    wasChewing = false;
  return (
    now: number,
    count: number,
    chewing: { rate: number; releasedAt: number } | undefined,
    quiet: boolean
  ) => {
    if (chewing) {
      if (!wasChewing) caught = now;
    } else if (count > previous) caught = now;
    else if (wasChewing) caught = -Infinity;
    previous = count;
    wasChewing = !!chewing;
    const age = now - caught;
    if (quiet || !Number.isFinite(age)) return { holding: 0, chew: 0 };
    const fade = chewing
      ? chewing.releasedAt < 0
        ? 0
        : ease(now - chewing.releasedAt, CHEW.decayMs)
      : ease(age - 650, 320);
    const holding = ease(age - DOM_HOP.ms * 0.56, 150) * (1 - fade);
    const wave = chewing
      ? now * 0.001 * Math.PI * 2 * Math.min(CHEW.maxHz, chewing.rate * CHEW.rateFraction)
      : age * 0.011;
    return { holding, chew: holding * (0.6 + 0.36 * Math.sin(wave)) };
  };
}
