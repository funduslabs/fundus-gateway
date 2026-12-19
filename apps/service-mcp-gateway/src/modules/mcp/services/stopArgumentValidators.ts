import { argumentValidatorWorkers } from "./argumentValidatorWorkers.ts";

/** Ends every worker of the pool, at shutdown; a later validation starts new ones. */
export async function stopArgumentValidators(): Promise<void> {
  const running = argumentValidatorWorkers.filter((entry) => entry !== undefined);
  argumentValidatorWorkers.fill(undefined);
  await Promise.allSettled(running.map((entry) => entry.worker.terminate()));
}
