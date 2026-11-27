/** Token from an `Authorization: Bearer …` header, or undefined. */
export function readBearerToken(header: string | undefined): string | undefined {
    const match = header?.match(/^Bearer\s+(\S+)$/i);
    return match?.[1];
}
