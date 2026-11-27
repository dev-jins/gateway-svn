import type { CanonicalError } from "../types/canonical-error.type";

type Mapped = Pick<CanonicalError, "code" | "severity">;

const actionNotAllowed: Mapped = { code: "ACTION_NOT_ALLOWED", severity: "fatal" };
const invalidBet: Mapped = { code: "INVALID_BET", severity: "recoverable" };

/** Provider A business error code → canonical (docs/multi-provider-gateway.html, "Canonical error taxonomy"). */
export const PROVIDER_A_ERROR_CODES: Readonly<Record<number, Mapped>> = {
    3: { code: "INSUFFICIENT_FUNDS", severity: "recoverable" },
    4: invalidBet,
    9: { code: "CURRENCY_UNSUPPORTED", severity: "fatal" },
    100: actionNotAllowed,
    101: actionNotAllowed,
    102: actionNotAllowed,
    103: actionNotAllowed,
    104: actionNotAllowed,
    105: actionNotAllowed,
    106: invalidBet,
    107: actionNotAllowed,
    108: invalidBet,
    109: { code: "SESSION_EXPIRED", severity: "fatal" },
    110: actionNotAllowed,
    111: { code: "GEO_BLOCKED", severity: "fatal" },
    112: { code: "SESSION_TAKEN_OVER", severity: "fatal" },
    115: actionNotAllowed,
    300: { code: "LOCALE_FALLBACK", severity: "info" },
};
