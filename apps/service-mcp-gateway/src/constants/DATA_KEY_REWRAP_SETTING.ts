/**
 * The PostgreSQL setting that marks a transaction of the data key rewrap,
 * the only code that reads the data key rows of every tenant. Set with `SET LOCAL` semantics by
 * `withDataKeyRewrapTransaction`.
 */
export const DATA_KEY_REWRAP_SETTING = "app.data_key_rewrap";
