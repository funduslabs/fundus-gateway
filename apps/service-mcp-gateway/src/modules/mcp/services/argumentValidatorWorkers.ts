import { argumentValidatorPoolSize } from "../constants/argumentValidatorPoolSize.ts";
import type { ArgumentValidatorWorker } from "../interfaces/ArgumentValidatorWorker.ts";

/** The worker of each slot of the pool, `undefined` until one is started. */
export const argumentValidatorWorkers: (ArgumentValidatorWorker | undefined)[] = Array.from({
  length: argumentValidatorPoolSize,
});
