/** The filters of `listAuditRecords` and `exportAuditRecords`, parsed; an empty list filters nothing. */
export interface IAuditRecordFilters {
  /** Records started at or after this time. */
  readonly from?: Date;
  /** Records started before this time. */
  readonly to?: Date;
  /** Only final records that reached their final state by this time (an export). */
  readonly finishedBy?: Date;
  /** Decisions: `allowed`, `denied`, `observed`. */
  readonly decisions: readonly string[];
  /** Reasons: `granted`, `permission_missing`, …. */
  readonly reasons: readonly string[];
  /** Outcomes: `succeeded`, `failed`, …. */
  readonly outcomes: readonly string[];
  /** Virtual server ids. */
  readonly virtualServerIds: readonly string[];
  /** Server ids. */
  readonly serverIds: readonly string[];
  /** Tool ids. */
  readonly toolIds: readonly string[];
  /** Pseudonyms `psn_…` or service account ids. */
  readonly principals: readonly string[];
  /** Client numbers, from the labels `Client <number>`. */
  readonly clientNumbers: readonly number[];
  /** Whether calls from the console are asked for, besides those of `clientNumbers`. */
  readonly isConsoleIncluded: boolean;
}
