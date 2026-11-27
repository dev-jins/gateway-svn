import type { GameEntry } from "./game-entry.type";

/** What a launch token stands for. The provider sessionKey never leaves the gateway. */
export interface Launch {
    game: GameEntry;
    sessionKey: string;
    demo: boolean;
}
