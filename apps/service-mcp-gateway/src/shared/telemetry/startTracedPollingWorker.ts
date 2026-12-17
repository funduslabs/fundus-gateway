import { attempt, type IResult } from "@fundusstack/core";
import { type PollingWorker, startPollingWorker } from "@fundusstack/events-server";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";
import { runInSpan } from "./runInSpan.ts";

/**
 * Starts a polling worker whose every round runs in a span of its own
 * (`spanName`), with a context whose logger names the span. A round that
 * returns `err(…)`, or throws in a library it calls, is logged at `warn`
 * with `failureMessage` and the name, code and stack trace of the error's
 * cause, and the worker waits for the next interval.
 */
export function startTracedPollingWorker(
  context: ApplicationContext,
  input: {
    readonly spanName: string;
    readonly failureMessage: string;
    /** The worker, the field `worker` of the entry of a failed round of `@fundusstack/events-server`. */
    readonly name: string;
    readonly intervalMs: number;
    readonly runRound: (context: ApplicationContext) => Promise<IResult<"more" | "idle", RequestError>>;
  },
): PollingWorker {
  return startPollingWorker({
    runRound: () =>
      runInSpan(context, { name: input.spanName }, async (logger) => {
        const round = await attempt(() => input.runRound({ ...context, logger }));
        if (!round.isOk) {
          logger.warn(input.failureMessage, errorFieldsOf(round.error));
          return "idle" as const;
        }
        if (round.value.isOk) return round.value.value;
        const failure = round.value.error.cause ?? round.value.error;
        logger.warn(input.failureMessage, errorFieldsOf(failure));
        return "idle" as const;
      }),
    intervalMs: input.intervalMs,
    logger: context.logger,
    name: input.name,
  });
}
