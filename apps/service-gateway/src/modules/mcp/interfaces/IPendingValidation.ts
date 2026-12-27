/** One validation waiting for its worker's answer. */
export interface IPendingValidation {
  /** Settles the validation with the worker's answer, or `undefined` when it took too long. */
  readonly resolve: (
    answer: { readonly paths?: readonly string[]; readonly unusable?: string } | undefined,
  ) => void;
  /** Fails the validation when the worker failed or exited. */
  readonly reject: (error: unknown) => void;
  /** The deadline of the validation, cleared once it is answered. */
  readonly timer: ReturnType<typeof setTimeout>;
}
