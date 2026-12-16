import { FundusError } from "@fundusstack/core";

/**
 * Settles with the work, or rejects with `unavailable` once `timeoutMs` has
 * passed, so a readiness check never hangs on an unreachable dependency.
 */
export async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new FundusError("unavailable", `No answer within ${timeoutMs} ms.`)),
      timeoutMs,
    );
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
