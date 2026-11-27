import { type Context, Hono } from "hono";

import type { GatewayDeps } from "../types/gateway-deps.type";
import type { GatewayStores } from "../types/gateway-stores.type";

/**
 * Slot family: the Game API path shape (`/api/v1/game/{key}/…`) with our launch token as the key. Slot clients only
 * change `VITE_API_URL`; the gateway swaps the token for the real sessionKey and forwards everything else unchanged.
 * TODO[techdebt]: passthrough only — no requestId idempotency or canonical slot protocol (events[], next, ext) yet,
 * because `@fep/protocol/slot` has no canonical schemas. Add `/v1/play` for slots once it does.
 */
export function createSlotProxyRoutes({ env, fetch }: GatewayDeps, { launches }: GatewayStores) {
    async function proxy(c: Context) {
        const token = c.req.param("token") ?? "";
        const launch = launches.get(token);
        if (launch?.game.family !== "slot") return c.json({}, 404);

        const prefix = `/api/v1/game/${token}`;
        const url = new URL(c.req.url);
        const target =
            `${env.providerAApiUrl.replace(/\/+$/, "")}/api/v1/game/${encodeURIComponent(launch.sessionKey)}` +
            url.pathname.slice(prefix.length) +
            url.search;
        const hasBody = c.req.method !== "GET" && c.req.method !== "HEAD";
        const headers: Record<string, string> = { Accept: c.req.header("Accept") ?? "application/json" };
        const contentType = c.req.header("Content-Type");
        if (contentType) headers["Content-Type"] = contentType;

        let upstream: Response;
        try {
            upstream = await fetch(target, {
                method: c.req.method,
                headers,
                body: hasBody ? await c.req.arrayBuffer() : undefined,
                redirect: "manual",
            });
        } catch {
            return c.json({}, 502);
        }
        const out = new Headers();
        for (const name of ["Content-Type", "Location"]) {
            const value = upstream.headers.get(name);
            if (value) out.set(name, value);
        }
        return new Response(upstream.body, { status: upstream.status, headers: out });
    }

    return new Hono().all("/api/v1/game/:token", proxy).all("/api/v1/game/:token/*", proxy);
}
