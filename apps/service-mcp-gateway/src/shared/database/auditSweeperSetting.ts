/**
 * The PostgreSQL setting that marks a transaction of the audit sweeper,
 * the only code that reads the `in_flight` records of every tenant
 * (ADR 0002 §8.5, ADR 0022). Set with `SET LOCAL` semantics by
 * `withAuditSweeperTransaction`.
 */
export const auditSweeperSetting = "app.audit_sweeper";
