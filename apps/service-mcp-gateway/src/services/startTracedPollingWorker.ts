import { attempt, err, type IResult } from "@fundusstack/platform-sdk/core";
import { type IPollingWorker, startPollingWorker } from "@fundusstack/server-sdk/events";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";
import { runInSpan } from "./runInSpan.ts";
import { requestErrorOf } from "../errors/requestErrorOf.ts";

/**
 * Starts a polling worker whose every round runs in a span of its own
 * (`spanName`), with a context whose logger names the span. A round that
 * returns `err(…)`, or throws in a library it calls, is logged at `warn`
 * with `failureMessage` and the name, code and stack trace of the error's
 * cause, and the worker waits for the next interval.
 *
 * @param context - The application context each round gets, with the logger of its span.
 * @param input - The span name, the failure message, the worker's name, the interval in ms and the round.
 * @returns The running worker.
 */
export function startTracedPollingWorker(
  context: IApplicationContext,
  input: {
    readonly spanName: string;
    readonly failureMessage: string;
    /** The worker, the field `worker` of the entry of a failed round of `@fundusstack/server-sdk/events`. */
    readonly name: string;
    readonly intervalMs: number;
    readonly runRound: (context: IApplicationContext) => Promise<IResult<"more" | "idle", IRequestError>>;
  },
): IPollingWorker {
  return startPollingWorker({
    runRound: async () => {
      const round = await runInSpan(context, { name: input.spanName }, async (logger) => {
        const ran = await attempt(() => input.runRound({ ...context, logger }));
        const result = ran.isOk ? ran.value : err(requestErrorOf(ran.error));
        if (!result.isOk)
          logger.warn(input.failureMessage, errorFieldsOf(result.error.cause ?? result.error));
        return result;
      });
      return round.isOk ? round.value : ("idle" as const);
    },
    intervalMs: input.intervalMs,
    logger: context.logger,
    name: input.name,
  });
}
