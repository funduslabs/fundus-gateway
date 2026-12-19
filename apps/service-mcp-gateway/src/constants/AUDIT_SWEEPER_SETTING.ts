/**
 * The PostgreSQL setting that marks a transaction of the audit sweeper,
 * the only code that reads the `in_flight` records of every tenant. Set with `SET LOCAL` semantics by
 * `withAuditSweeperTransaction`.
 */
export const AUDIT_SWEEPER_SETTING = "app.audit_sweeper";
