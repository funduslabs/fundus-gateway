import { useArgumentValidatorPool } from "../clients/useArgumentValidatorPool.ts";

/** Ends every worker of the pool, at shutdown; a later validation starts new ones. */
export async function stopArgumentValidators(): Promise<void> {
  const { workers } = useArgumentValidatorPool();
  const running = [...workers.values()];
  workers.clear();
  await Promise.allSettled(running.map((entry) => entry.worker.terminate()));
}
