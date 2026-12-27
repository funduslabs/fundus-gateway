/** The message of a refused registration, and the field it concerns. */
export interface IRegistrationRefusal {
  /** The key of the message, naming the next step. */
  readonly key: string;
  /** The field it concerns: `prefix`, `url` or `variable:<name>`. */
  readonly field?: string;
}
