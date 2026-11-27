import { Hono } from "hono";
import { cors } from "hono/cors";

import { createCrashRoutes } from "./routes/create-crash-routes";
import { createLaunchRoutes, LAUNCH_TTL_MS } from "./routes/create-launch-routes";
import { createSlotProxyRoutes } from "./routes/create-slot-proxy-routes";
import type { GatewayDeps } from "./types/gateway-deps.type";
import type { GatewayStores } from "./types/gateway-stores.type";
import { createTtlMap } from "./utils/create-ttl-map";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

/** The gateway as a Hono app. State lives in the returned app's stores; dependencies come in for tests. */
export function createApp(deps: GatewayDeps) {
    const stores: GatewayStores = {
        launches: createTtlMap(LAUNCH_TTL_MS),
        crashSessions: createTtlMap(SESSION_TTL_MS),
        playResults: createTtlMap(IDEMPOTENCY_TTL_MS),
    };

    return new Hono()
        .use(
            cors({
                origin: deps.env.corsOrigin,
                allowHeaders: ["Authorization", "Content-Type", "Accept", "Last-Event-ID", "Cache-Control"],
                allowMethods: ["GET", "POST", "OPTIONS"],
            })
        )
        .get("/health", (c) => c.json({ ok: true }))
        .route("/", createLaunchRoutes(deps, stores))
        .route("/", createCrashRoutes(deps, stores))
        .route("/", createSlotProxyRoutes(deps, stores));
}
