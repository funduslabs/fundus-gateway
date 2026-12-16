/** The caller filtered by, and what to do when it changes. */
export interface IAuditCallerFilterProps {
  /** The pseudonym or service account id filtered by, if any. */
  readonly principal: string | undefined;
  /** Called with a valid caller, or `null` once the field is empty. */
  readonly onChange: (value: string | null) => void;
}
