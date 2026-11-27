import { describe, expect, it } from "bun:test";

import { createApp } from "./app";

const API = "https://provider-a.test";
const MERCURE = "https://mercure.test/.well-known/mercure";
const SESSION_KEY = "$2y$10$secret/key";

const myStats = {
    roundId: 88,
    state: "running",
    multiplier: 1.37,
    startAt: 1764089995000,
    crashPoint: null,
    history: [{ roundId: 87, crashPoint: "3.10", ts: 1764089990000 }],
    myBet: null,
    bets: [],
    topWins: [],
    myBetsList: [],
    lastEvent: null,
    balance: { sessionKey: SESSION_KEY, currency: "USD", amount: "102.00" },
};
const balance = (amount: string) => ({ balance: { sessionKey: SESSION_KEY, currency: "USD", amount } });

/** Fake Provider A: Game API + a Mercure hub that stays open. Records every call. */
function createProvider(betResponse: () => Response = () => Response.json(balance("101.00"))) {
    const calls: string[] = [];
    const gameUrl = `${API}/api/v1/game/${encodeURIComponent(SESSION_KEY)}`;
    const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url === gameUrl) {
            return Response.json({
                fingerprint: "fp-1",
                server: { url: MERCURE, publicTopic: "pub", playerTopic: "me", subscriberToken: "sub" },
                crashInit: myStats,
            });
        }
        if (url === `${gameUrl}/crash/myStats`) return Response.json(myStats);
        if (url === `${gameUrl}/crash/bet`) return betResponse();
        if (url === `${gameUrl}/tournaments`) return Response.json({ tournaments: [] });
        if (url.startsWith(MERCURE)) {
            return new Response(new ReadableStream(), { headers: { "Content-Type": "text/event-stream" } });
        }
        return new Response("not found", { status: 404 });
    };
    return { calls, fetch: fetch as typeof globalThis.fetch };
}

function createGateway(provider = createProvider()) {
    const app = createApp({
        env: {
            providerAApiUrl: API,
            corsOrigin: "*",
            clientUrls: { gameone: "https://g1.test", crashone: "https://c1.test" },
        },
        fetch: provider.fetch,
    });
    const post = (path: string, body: unknown, token?: string) =>
        app.request(path, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify(body),
        });
    return { app, post, provider };
}

async function openCrashSession(gateway = createGateway()) {
    const launch = await gateway.post("/v1/launch", { gameId: "prov-a:crashone", sessionKey: SESSION_KEY });
    const { launchToken, url } = (await launch.json()) as { launchToken: string; url: string };
    expect(url).toBe(`https://c1.test/?launchToken=${launchToken}`);
    const response = await gateway.post("/v1/sessions", {}, launchToken);
    const text = await response.text();
    return { ...gateway, response, text, init: JSON.parse(text) };
}

const bet = { requestId: "0b8f6a3e-4c1d-4e2a-9f7b-2d5c8e1a6b90", action: "bet", lane: 1, bet: "1.00" };

describe("crash", () => {
    it("opens a session without leaking provider secrets", async () => {
        const { response, text, init } = await openCrashSession();
        expect(response.status).toBe(200);
        expect(init.stream).toEqual({ kind: "sse", url: "/v1/stream" });
        expect(init.money.balance).toBe("102.00");
        for (const secret of [SESSION_KEY, "fp-1", "sub", MERCURE]) expect(text).not.toContain(secret);
    });

    it("answers a repeated requestId without betting twice", async () => {
        const { post, init, provider } = await openCrashSession();
        const first = await post("/v1/play", bet, init.session.token);
        const second = await post("/v1/play", bet, init.session.token);
        expect(await first.json()).toEqual({ balance: "101.00" });
        expect(await second.json()).toEqual({ balance: "101.00" });
        const bets = provider.calls.filter((call) => call.endsWith("/crash/bet"));
        expect(bets).toHaveLength(1);
    });

    it("maps a Provider A business error to the canonical taxonomy", async () => {
        const provider = createProvider(() =>
            Response.json({ errorCode: 3, errorLevel: "ALERT", errorMessage: "Not enough money" }, { status: 422 })
        );
        const { post, init } = await openCrashSession(createGateway(provider));
        const response = await post("/v1/play", bet, init.session.token);
        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({
            code: "INSUFFICIENT_FUNDS",
            severity: "recoverable",
            providerCode: 3,
            message: "Not enough money",
        });
    });

    it("starts the stream with a snapshot", async () => {
        const { app, init } = await openCrashSession();
        const response = await app.request("/v1/stream", {
            headers: { Authorization: `Bearer ${init.session.token}` },
        });
        const reader = response.body?.getReader();
        let text = "";
        while (!text.includes("\n\n")) {
            const chunk = await reader?.read();
            if (!chunk || chunk.done) break;
            text += new TextDecoder().decode(chunk.value);
        }
        await reader?.cancel();
        const data = JSON.parse(text.match(/^data: (.*)$/m)?.[1] ?? "null");
        expect(data).toMatchObject({
            type: "snapshot",
            balance: "102.00",
            lanes: [{ roundId: "88", phase: "running" }],
        });
    });

    it("rejects unknown tokens and bad commands", async () => {
        const { post, init } = await openCrashSession();
        expect((await post("/v1/play", bet, "nope")).status).toBe(401);
        expect((await post("/v1/sessions", {}, "nope")).status).toBe(401);
        expect((await post("/v1/play", { ...bet, bet: 1 }, init.session.token)).status).toBe(400);
    });
});

describe("launch", () => {
    it("rejects unknown games and missing session keys", async () => {
        const { post } = createGateway();
        expect((await post("/v1/launch", { gameId: "prov-a:nope", sessionKey: SESSION_KEY })).status).toBe(404);
        expect((await post("/v1/launch", { gameId: "prov-a:gameone" })).status).toBe(400);
    });
});

describe("slot proxy", () => {
    it("swaps the launch token for the provider sessionKey", async () => {
        const { app, post, provider } = createGateway();
        const launch = await post("/v1/launch", { gameId: "prov-a:gameone", sessionKey: SESSION_KEY });
        const { launchToken, url } = (await launch.json()) as { launchToken: string; url: string };
        expect(url).toBe(`https://g1.test/?sessionKey=${launchToken}`);

        const response = await app.request(`/api/v1/game/${launchToken}/tournaments`);
        expect(await response.json()).toEqual({ tournaments: [] });
        expect(provider.calls).toEqual([`GET ${API}/api/v1/game/${encodeURIComponent(SESSION_KEY)}/tournaments`]);
        expect((await app.request("/api/v1/game/unknown/tournaments")).status).toBe(404);
    });
});

describe("client contract", () => {
    it("works with the crash client's own gateway transport", async () => {
        const { createGatewayCrashTransport } = await import("@fep/protocol/crash");
        const { app, post } = createGateway();
        const launch = await post("/v1/launch", { gameId: "prov-a:crashone", sessionKey: SESSION_KEY });
        const { launchToken } = (await launch.json()) as { launchToken: string };

        const transport = createGatewayCrashTransport({
            baseUrl: "https://gw.test",
            launchToken,
            fetch: ((input: RequestInfo | URL, init?: RequestInit) => app.request(String(input), init)) as typeof fetch,
        });
        const init = await transport.init();
        expect(init.game.id).toBe("prov-a:crashone");
        expect(await transport.play({ ...bet, action: "bet", lane: 1 })).toEqual({ balance: "101.00" });

        const first = await new Promise<{ type: string }>((resolve, reject) => {
            const close = transport.subscribe({
                onEvent: (event) => {
                    close();
                    resolve(event);
                },
                onStatus: () => undefined,
                onError: reject,
            });
        });
        expect(first.type).toBe("snapshot");
    });
});
