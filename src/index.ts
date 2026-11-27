import { createApp } from "./app";
import { readEnv } from "./utils/read-env";

const app = createApp({ env: readEnv(process.env), fetch: (input, init) => globalThis.fetch(input, init) });

export default {
    port: Number(process.env.PORT ?? 3000),
    // Above the SSE heartbeat (15 s), so Bun never drops an idle stream.
    idleTimeout: 30,
    fetch: app.fetch,
};
