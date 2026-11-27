import type { createTtlMap } from "../utils/create-ttl-map";
import type { CrashSession } from "./crash-session.type";
import type { Launch } from "./launch.type";

/** Gateway state, keyed by the tokens it hands out. */
export interface GatewayStores {
    launches: ReturnType<typeof createTtlMap<Launch>>;
    crashSessions: ReturnType<typeof createTtlMap<CrashSession>>;
    /** `${sessionToken}:${requestId}` → the first answer, so a retried command never plays twice. */
    playResults: ReturnType<typeof createTtlMap<Promise<{ status: number; body: unknown }>>>;
}
