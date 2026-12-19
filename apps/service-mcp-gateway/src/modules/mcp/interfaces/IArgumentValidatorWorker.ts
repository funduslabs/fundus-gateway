import type { Worker } from "node:worker_threads";
import type { IPendingValidation } from "./IPendingValidation.ts";

/** A worker of the pool and the validations it runs. */
export interface IArgumentValidatorWorker {
  readonly worker: Worker;
  readonly pending: Map<number, IPendingValidation>;
  /** Settles `true` once the worker has loaded its validator, `false` when it failed or took too long to start. */
  readonly ready: Promise<boolean>;
}
