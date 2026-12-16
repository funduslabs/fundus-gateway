/** The pseudonym asked for, the calls the request cites, and how to cancel. */
export interface IRequestReidentificationFormProps {
  /** The pseudonym whose person is asked for. */
  readonly pseudonym: string;
  /** The calls of the pseudonym the request cites, 1 to 100. */
  readonly auditRecordIds: readonly string[];
  /** Cancels the request. */
  readonly onCancel: () => void;
}
