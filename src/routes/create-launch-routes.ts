import { Hono } from "hono";

import { GAMES } from "../config/games";
import { launchRequestSchema } from "../schemas/launch-request.schema";
import type { GatewayDeps } from "../types/gateway-deps.type";
import type { GatewayStores } from "../types/gateway-stores.type";

/** Lifetime of a launch token: long enough to reload the game tab, short enough not to outlive the visit. */
export const LAUNCH_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * `POST /v1/launch` — swaps a provider session for a gateway launch token and returns our game URL.
 * Crash clients read `?launchToken=` (gateway transport); slot clients read `?sessionKey=` and must point
 * `VITE_API_URL` at the gateway, which proxies the Game API (see create-slot-proxy-routes).
 */
export function createLaunchRoutes({ env }: GatewayDeps, { launches }: GatewayStores) {
    return new Hono().post("/v1/launch", async (c) => {
        const parsed = launchRequestSchema.safeParse(await c.req.json().catch(() => undefined));
        if (!parsed.success) {
            return c.json(
                { code: "INVALID_REQUEST", severity: "fatal", providerCode: null, message: parsed.error.message },
                400
            );
        }
        const { gameId, sessionKey, demo } = parsed.data;
        const game = GAMES[gameId];
        const clientUrl = game && env.clientUrls[game.clientId];
        if (!game || !clientUrl) {
            return c.json(
                { code: "GAME_NOT_FOUND", severity: "fatal", providerCode: null, message: `Unknown game ${gameId}` },
                404
            );
        }

        const launchToken = crypto.randomUUID();
        launches.set(launchToken, { game, sessionKey, demo });
        const url = new URL(clientUrl);
        url.searchParams.set(game.family === "crash" ? "launchToken" : "sessionKey", launchToken);
        return c.json({ launchToken, url: url.href, expiresAt: new Date(Date.now() + LAUNCH_TTL_MS).toISOString() });
    });
}
