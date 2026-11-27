/** Error body of every gateway endpoint. `providerCode` is the native code, for support and logs. */
export interface CanonicalError {
    code: string;
    severity: "fatal" | "recoverable" | "retryable" | "info";
    providerCode: number | null;
    message: string;
}
