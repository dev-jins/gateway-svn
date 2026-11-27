import type { GatewayEnv } from "../types/gateway-env.type";

/** Gateway settings from environment variables. Throws when a required one is missing. */
export function readEnv(source: Record<string, string | undefined>): GatewayEnv {
    const providerAApiUrl = source.PROVIDER_A_API_URL;
    if (!providerAApiUrl) throw new Error("Env: PROVIDER_A_API_URL is required");
    const cors = source.CORS_ORIGIN ?? "*";
    return {
        providerAApiUrl,
        corsOrigin: cors === "*" ? "*" : cors.split(",").map((origin) => origin.trim()),
        clientUrls: {
            gameone: source.CLIENT_URL_GAMEONE ?? "http://localhost:4300",
            crashone: source.CLIENT_URL_CRASHONE ?? "http://localhost:4310",
        },
    };
}
