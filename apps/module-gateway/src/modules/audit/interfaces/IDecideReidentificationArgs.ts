import type { IReidentificationOutcome } from "./IReidentificationOutcome.ts";

/** A decision on a re-identification request as the second person sends it. */
export interface IDecideReidentificationArgs {
  /** Whether the request is approved or rejected. */
  readonly kind: IReidentificationOutcome;
  /** The comment both outcomes need, trimmed. */
  readonly reason: string;
}
