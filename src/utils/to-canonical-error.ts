import { GameApiError } from "@fep/protocol";

import { PROVIDER_A_ERROR_CODES } from "../config/error-codes";
import type { CanonicalError } from "../types/canonical-error.type";

const LEVEL_TO_SEVERITY = { CRITICAL: "fatal", ALERT: "recoverable", WARNING: "info" } as const;

/** Anything a connector throws → HTTP status + canonical error body. */
export function toCanonicalError(error: unknown): { status: 400 | 401 | 422 | 502; body: CanonicalError } {
    if (!(error instanceof GameApiError)) {
        // Network failure, timeout or a provider answer the mapper could not parse.
        const message = error instanceof Error ? error.message : String(error);
        return {
            status: 502,
            body: { code: "PROVIDER_UNAVAILABLE", severity: "retryable", providerCode: null, message },
        };
    }
    const { detail } = error;
    switch (detail.kind) {
        case "business": {
            const mapped = PROVIDER_A_ERROR_CODES[detail.code] ?? {
                code: "PROVIDER_ERROR",
                severity: LEVEL_TO_SEVERITY[detail.level],
            };
            return { status: 422, body: { ...mapped, providerCode: detail.code, message: detail.message } };
        }
        case "not-found":
            return {
                status: 401,
                body: { code: "SESSION_EXPIRED", severity: "fatal", providerCode: null, message: "Session not found" },
            };
        case "validation":
        case "parse":
            return {
                status: 400,
                body: { code: "INVALID_REQUEST", severity: "fatal", providerCode: null, message: error.message },
            };
        case "unexpected":
            return {
                status: 502,
                body: {
                    code: "PROVIDER_UNAVAILABLE",
                    severity: "retryable",
                    providerCode: null,
                    message: error.message,
                },
            };
    }
}
