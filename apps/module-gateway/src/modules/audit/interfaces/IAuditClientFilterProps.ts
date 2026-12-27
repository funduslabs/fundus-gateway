/** The client filtered by, and what to do when it changes. */
export interface IAuditClientFilterProps {
  /** The label of the client filtered by, if any. */
  readonly client: string | undefined;
  /** Called with a valid label, or `null` once the field is empty. */
  readonly onChange: (value: string | null) => void;
}
