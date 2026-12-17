import { attempt, err, type IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";

/**
 * The outcome of the work, or `unavailable` once `timeoutMs` has passed, so
 * a readiness check never hangs on an unreachable dependency. A failure of
 * the work is the cause of an `internal`.
 */
export async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<IResult<T, RequestError>> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<IResult<T, RequestError>>((resolve) => {
    timer = setTimeout(
      () => resolve(err({ code: "unavailable", detail: `No answer within ${timeoutMs} ms.` })),
      timeoutMs,
    );
  });
  const done = attempt(() => work).then((outcome): IResult<T, RequestError> =>
    outcome.isOk
      ? outcome
      : err({ code: "internal", detail: "The dependency did not answer.", cause: outcome.error }),
  );
  const outcome = await Promise.race([done, timeout]);
  clearTimeout(timer);
  return outcome;
}
