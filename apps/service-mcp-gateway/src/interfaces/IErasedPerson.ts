/** The person a step of the erasure of a person works on. */
export interface IErasedPerson {
  /** The platform's id of the person. */
  readonly userId: string;
  /** The person's pseudonym, only when its mapping row is locked `FOR UPDATE` in the transaction. */
  readonly pseudonym: string | undefined;
}
