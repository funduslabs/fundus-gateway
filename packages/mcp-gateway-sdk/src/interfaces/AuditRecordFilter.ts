import type { AuditRecord } from "./AuditRecord.ts";

/** The `filter[…]` of `auditRecords.list` and `exportRecords`; list values match any of them. */
export interface AuditRecordFilter {
  /** Records started at or after this time (ISO 8601 with an offset). */
  readonly from?: string;
  /** Records started before this time (ISO 8601 with an offset). */
  readonly to?: string;
  /** Decisions. */
  readonly decision?: readonly AuditRecord["decision"][];
  /** Reasons. */
  readonly reason?: readonly AuditRecord["reason"][];
  /** Outcomes. */
  readonly outcome?: readonly NonNullable<AuditRecord["outcome"]>[];
  /** Virtual server ids. */
  readonly virtualServer?: readonly string[];
  /** Server ids. */
  readonly server?: readonly string[];
  /** Tool ids. */
  readonly tool?: readonly string[];
  /** Pseudonyms `psn_…` or service account ids `sac_…`. */
  readonly principal?: readonly string[];
  /** Client labels: `Client 1`, `Client 2`, …. */
  readonly client?: readonly string[];
}
