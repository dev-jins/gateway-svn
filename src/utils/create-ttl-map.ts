/**
 * A Map whose entries expire `ttlMs` after their last `set`. Expired entries are dropped on read and by a sweep.
 * ponytail: in-process, so one gateway instance only; move to Redis (TTL keys) to scale horizontally.
 */
export function createTtlMap<V>(ttlMs: number) {
    const entries = new Map<string, { value: V; expiresAt: number }>();
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of entries) if (entry.expiresAt <= now) entries.delete(key);
    }, 60_000).unref();

    return {
        get(key: string): V | undefined {
            const entry = entries.get(key);
            if (!entry) return undefined;
            if (entry.expiresAt > Date.now()) return entry.value;
            entries.delete(key);
            return undefined;
        },
        set(key: string, value: V): void {
            entries.set(key, { value, expiresAt: Date.now() + ttlMs });
        },
    };
}
