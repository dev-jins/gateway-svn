import type { CrashCapabilities, CrashInit } from "@fep/protocol/crash";

/** One playable game behind the gateway (provider registry, docs/crash-architecture.html level 3). */
export type GameEntry =
    | { id: string; provider: "prov-a"; family: "slot"; clientId: string }
    | {
          id: string;
          provider: "prov-a";
          family: "crash";
          clientId: string;
          /** What Provider A's API does not send. */
          crash: { decimals: number; bets: CrashInit["bets"]; capabilities: CrashCapabilities & { lanes: 1 } };
      };
