export interface GatewayEnv {
    /** Origin of Provider A's Game API, e.g. `https://api.example.com`. */
    providerAApiUrl: string;
    /** Allowed browser origins; `*` for any. */
    corsOrigin: string | string[];
    /** Game client URL per clientId. */
    clientUrls: Record<string, string>;
}
