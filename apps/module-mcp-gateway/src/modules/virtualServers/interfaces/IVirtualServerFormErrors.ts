/** What is wrong with the form's values, per field; `undefined` where nothing is. */
export interface IVirtualServerFormErrors {
  /** The name's problem. */
  readonly name: string | undefined;
  /** The URL name's problem. */
  readonly slug: string | undefined;
  /** The description's problem. */
  readonly description: string | undefined;
  /** The selected tools' problem. */
  readonly tools: string | undefined;
}
