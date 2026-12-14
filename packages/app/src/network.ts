import type { BaseChainId } from "@critter-crumbs/core";

export function appChainId(): BaseChainId {
  return import.meta.env.EAS_CHAIN_ID === "8453" ? 8453 : 84532;
}

export function environmentCopy() {
  const mainnet = appChainId() === 8453;
  if (mainnet && import.meta.env.VERCEL_ENV === "production")
    return {
      badge: "app.environment.live",
      chip: "app.environment.liveChip",
      help: null,
      why: "why.runs.live",
    } as const;
  return {
    badge: mainnet ? "app.environment.mainnet" : "app.environment.badge",
    chip: "app.environment.chip",
    help: "app.environment.help",
    why: mainnet ? "why.runs.mainnet" : "why.runs.beta",
  } as const;
}
