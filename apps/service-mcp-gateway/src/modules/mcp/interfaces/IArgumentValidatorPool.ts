import type { IArgumentValidatorWorker } from "./IArgumentValidatorWorker.ts";

/** The pool of argument validator workers, shared by every validation of the process. */
export interface IArgumentValidatorPool {
  /** The worker of each slot of the pool, by slot; a slot without one starts one on demand. */
  readonly workers: Map<number, IArgumentValidatorWorker>;
  /** The ID of the next validation; it also picks the slot, in turn. */
  readonly nextId: () => number;
}
