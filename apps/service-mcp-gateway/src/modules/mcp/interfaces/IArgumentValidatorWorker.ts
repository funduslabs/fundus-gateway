import type { Worker } from "node:worker_threads";
import type { IPendingValidation } from "./IPendingValidation.ts";

/** A worker of the pool and the validations it runs. */
export interface IArgumentValidatorWorker {
  /** The worker thread that compiles the schemas and validates the arguments. */
  readonly worker: Worker;
  /** The validations sent to the worker and not yet answered, by validation ID. */
  readonly pending: Map<number, IPendingValidation>;
  /** Settles `true` once the worker has loaded its validator, `false` when it failed or took too long to start. */
  readonly ready: Promise<boolean>;
}
