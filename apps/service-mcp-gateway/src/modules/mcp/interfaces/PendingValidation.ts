/** One validation waiting for its worker's answer. */
export interface PendingValidation {
  readonly resolve: (answer: { readonly paths?: string[]; readonly unusable?: string } | undefined) => void;
  readonly reject: (error: unknown) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}
