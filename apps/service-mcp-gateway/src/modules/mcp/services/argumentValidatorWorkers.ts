import { ARGUMENT_VALIDATOR_POOL_SIZE } from "../constants/ARGUMENT_VALIDATOR_POOL_SIZE.ts";
import type { IArgumentValidatorWorker } from "../interfaces/IArgumentValidatorWorker.ts";

/** The worker of each slot of the pool, `undefined` until one is started. */
export const argumentValidatorWorkers: (IArgumentValidatorWorker | undefined)[] = Array.from({
  length: ARGUMENT_VALIDATOR_POOL_SIZE,
});
