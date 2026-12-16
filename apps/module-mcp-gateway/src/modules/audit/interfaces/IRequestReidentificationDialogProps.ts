/** The pseudonym a list is filtered by, and the calls of it the list shows. */
export interface IRequestReidentificationDialogProps {
  /** The pseudonym. */
  readonly pseudonym: string;
  /** The calls of the pseudonym the list shows. */
  readonly auditRecordIds: readonly string[];
}
