/** A message of an argument validator worker: that it is ready, or the answer to one validation. */
export interface IArgumentValidatorMessage {
  /** `true` once the worker has loaded its validator. */
  readonly isReady?: boolean;
  /** The ID of the validation it answers. */
  readonly id: number;
  /** The failing argument paths. */
  readonly paths?: readonly string[];
  /** Why the pinned schema admits no call. */
  readonly unusable?: string;
}
