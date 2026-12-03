/**
 * The PostgreSQL setting that marks a transaction of the re-identification
 * sweeper, the only code that reads the deadlines of every tenant
 * (ADR 0003 §3.4). Set with `SET LOCAL` semantics by
 * `withReidentificationSweeperTransaction`.
 */
export const reidentificationSweeperSetting = "app.reidentification_sweeper";
