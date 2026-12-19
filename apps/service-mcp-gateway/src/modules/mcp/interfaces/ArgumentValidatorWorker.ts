import type { Worker } from "node:worker_threads";
import type { PendingValidation } from "./PendingValidation.ts";

/** A worker of the pool and the validations it runs. */
export interface ArgumentValidatorWorker {
  readonly worker: Worker;
  readonly pending: Map<number, PendingValidation>;
  /** Settles `true` once the worker has loaded its validator, `false` when it failed or took too long to start. */
  readonly ready: Promise<boolean>;
}
