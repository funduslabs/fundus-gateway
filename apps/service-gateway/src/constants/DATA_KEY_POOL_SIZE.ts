/**
 * Connections per replica for the data keys, apart from `database.poolSize`.
 * Concurrent requests of a tenant share one read of its key, so few are enough.
 */
export const DATA_KEY_POOL_SIZE = 2;
