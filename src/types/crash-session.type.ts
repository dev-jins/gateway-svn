import type { CrashTransport } from "@fep/protocol/crash";

/** An open crash game: Connector A holds the fingerprint and Mercure credentials inside the transport. */
export interface CrashSession {
    transport: CrashTransport;
}
