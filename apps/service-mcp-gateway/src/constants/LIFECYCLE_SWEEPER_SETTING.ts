/**
 * The PostgreSQL setting that marks a transaction of the sweeper of handled
 * deliveries, which deletes those of every tenant that are old enough. Set
 * with `SET LOCAL` semantics by `withLifecycleSweeperTransaction`.
 */
export const LIFECYCLE_SWEEPER_SETTING = "app.lifecycle_sweeper";
