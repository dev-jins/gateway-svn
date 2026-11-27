import type { GatewayEnv } from "./gateway-env.type";

export interface GatewayDeps {
    env: GatewayEnv;
    /** Outgoing calls to providers; replaced in tests. */
    fetch: typeof fetch;
}
