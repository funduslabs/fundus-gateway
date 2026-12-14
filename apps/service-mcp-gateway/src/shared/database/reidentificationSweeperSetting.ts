/**
 * The PostgreSQL setting that marks a transaction of the re-identification
 * sweeper, the only code that reads the deadlines of every tenant. Set with `SET LOCAL` semantics by
 * `withReidentificationSweeperTransaction`.
 */
export const reidentificationSweeperSetting = "app.reidentification_sweeper";
