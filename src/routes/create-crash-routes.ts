import { createDirectCrashTransport } from "@fep/mapper-provider-a/crash";
import { type CrashInit, crashCommandSchema } from "@fep/protocol/crash";
import { type Context, Hono } from "hono";
import { streamSSE } from "hono/streaming";

import type { GatewayDeps } from "../types/gateway-deps.type";
import type { GatewayStores } from "../types/gateway-stores.type";
import { readBearerToken } from "../utils/read-bearer-token";
import { toCanonicalError } from "../utils/to-canonical-error";

/** Keeps proxies from closing an idle stream (docs/crash-architecture.html, "Proxies buffering SSE"). */
const HEARTBEAT_MS = 15_000;

const unauthorized = (c: Context) =>
    c.json(
        { code: "SESSION_EXPIRED", severity: "fatal", providerCode: null, message: "Unknown or expired token" },
        401
    );

/**
 * Crash family, canonical protocol (`@fep/protocol/crash`): `/v1/sessions`, `/v1/play`, `/v1/stream`.
 * Connector A is the provider-A mapper's direct transport running server-side — the same pure mapper the browser uses
 * in direct mode, so the fingerprint, sessionKey and Mercure credentials stay here.
 * ponytail: one upstream Mercure connection per client stream, because Provider A's subscriber token is per player;
 * move to a room hub (one upstream per provider × game, Redis fan-out) once Provider A offers a service token.
 */
export function createCrashRoutes(deps: GatewayDeps, { launches, crashSessions, playResults }: GatewayStores) {
    return new Hono()
        .post("/v1/sessions", async (c) => {
            const launch = launches.get(readBearerToken(c.req.header("Authorization")) ?? "");
            if (launch?.game.family !== "crash") return unauthorized(c);

            const transport = createDirectCrashTransport({
                ...launch.game.crash,
                game: { id: launch.game.id, provider: launch.game.provider, clientId: launch.game.clientId },
                baseUrl: deps.env.providerAApiUrl,
                sessionKey: launch.sessionKey,
                demo: launch.demo,
                fetch: deps.fetch,
            });
            let init: CrashInit;
            try {
                // Rotates the provider fingerprint: a second tab with the same launch token takes the session over.
                init = await transport.init();
            } catch (error) {
                const { status, body } = toCanonicalError(error);
                return c.json(body, status);
            }

            const token = crypto.randomUUID();
            crashSessions.set(token, { transport });
            // The mapper fills token and stream with the provider's values; never send those to the browser.
            return c.json({
                ...init,
                session: { ...init.session, token },
                stream: { kind: "sse", url: "/v1/stream" },
            } satisfies CrashInit);
        })

        .post("/v1/play", async (c) => {
            const token = readBearerToken(c.req.header("Authorization")) ?? "";
            const session = crashSessions.get(token);
            if (!session) return unauthorized(c);
            crashSessions.set(token, session);

            const parsed = crashCommandSchema.safeParse(await c.req.json().catch(() => undefined));
            if (!parsed.success) {
                return c.json(
                    { code: "INVALID_REQUEST", severity: "fatal", providerCode: null, message: parsed.error.message },
                    400
                );
            }

            // The first answer for a requestId — success or failure — is the answer: a retry after a lost response
            // must not bet or cash out twice. The stream's snapshot shows the true state after a failure.
            const key = `${token}:${parsed.data.requestId}`;
            let result = playResults.get(key);
            if (!result) {
                result = session.transport.play(parsed.data).then(
                    (body) => ({ status: 200, body }),
                    (error: unknown) => toCanonicalError(error)
                );
                playResults.set(key, result);
            }
            const { status, body } = await result;
            return c.json(body as object, status as 200);
        })

        .get("/v1/stream", (c) => {
            const session = crashSessions.get(readBearerToken(c.req.header("Authorization")) ?? "");
            if (!session) return unauthorized(c);
            c.header("X-Accel-Buffering", "no");

            return streamSSE(c, async (stream) => {
                // Last-Event-ID is ignored: every connection starts with a fresh snapshot, which resets the client.
                let queue = Promise.resolve();
                const write = (send: () => Promise<unknown>) => {
                    queue = queue.then(send).then(
                        () => undefined,
                        () => undefined
                    );
                };
                await new Promise<void>((resolve) => {
                    let close: (() => void) | undefined;
                    const heartbeat = setInterval(() => write(() => stream.write(": ping\n\n")), HEARTBEAT_MS);
                    const finish = () => {
                        clearInterval(heartbeat);
                        close?.();
                        resolve();
                    };
                    stream.onAbort(finish);
                    close = session.transport.subscribe({
                        onEvent: (event) =>
                            write(() => stream.writeSSE({ id: String(event.seq), data: JSON.stringify(event) })),
                        // Upstream refused for good (401/403/404): end the stream, the client reconnects or gives up.
                        onStatus: (status) => {
                            if (status === "offline") finish();
                        },
                        onError: (error) => console.error("crash stream:", error),
                    });
                });
                await queue;
            });
        });
}
