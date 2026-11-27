import type { GameEntry } from "../types/game-entry.type";

/**
 * Provider registry: every game the gateway can launch, keyed by catalog id.
 * TODO[techdebt]: crashone limits and capabilities are placeholders copied from the client's direct-mode config —
 * confirm with Provider A, then move the registry to Postgres when a second provider arrives.
 */
export const GAMES: Readonly<Record<string, GameEntry>> = {
    "prov-a:gameone": { id: "prov-a:gameone", provider: "prov-a", family: "slot", clientId: "gameone" },
    "prov-a:crashone": {
        id: "prov-a:crashone",
        provider: "prov-a",
        family: "crash",
        clientId: "crashone",
        crash: {
            decimals: 2,
            bets: { min: "0.10", max: "100.00", default: "1.00" },
            capabilities: {
                lanes: 1,
                autoCashout: { min: "1.01" },
                curve: { kind: "ticks" },
                liveBets: true,
                betWhileRunning: "reject",
                freeRounds: false,
            },
        },
    },
};
