import type { BaseChainId } from "@critter-crumbs/core";

export function appChainId(): BaseChainId {
  return import.meta.env.EAS_CHAIN_ID === "8453" ? 8453 : 84532;
}
