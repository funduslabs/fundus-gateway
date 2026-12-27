import { attempt, err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The outcome of the work, or `unavailable` once `timeoutMs` has passed, so
 * a readiness check never hangs on an unreachable dependency. A failure of
 * the work is the cause of an `internal`.
 *
 * @param work - The pending work, such as a query of a dependency.
 * @param timeoutMs - How long to wait, in milliseconds.
 * @returns The work's value, `unavailable` after the timeout, or `internal` when the work failed.
 */
export async function withTimeout<TValue>(
  work: Promise<TValue>,
  timeoutMs: number,
): Promise<IResult<TValue, IRequestError>> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<IResult<TValue, IRequestError>>((resolve) => {
    timer = setTimeout(
      () => resolve(err({ code: "unavailable", detail: `No answer within ${timeoutMs} ms.` })),
      timeoutMs,
    );
  });
  const done = attempt(() => work).then((outcome): IResult<TValue, IRequestError> =>
    outcome.isOk
      ? outcome
      : err({ code: "internal", detail: "The dependency did not answer.", cause: outcome.error }),
  );
  const outcome = await Promise.race([done, timeout]);
  clearTimeout(timer);
  return outcome;
}
