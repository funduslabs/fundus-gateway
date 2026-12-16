import { type PollingWorker, startPollingWorker } from "@fundusstack/events-server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";
import { runInSpan } from "./runInSpan.ts";

/**
 * Starts a polling worker whose every round runs in a span of its own
 * (`spanName`), with a context whose logger names the span. A round that
 * fails is logged at `warn` with `failureMessage` and the error's name,
 * code and stack trace, and the worker waits for the next interval.
 */
export function startTracedPollingWorker(
  context: ApplicationContext,
  input: {
    readonly spanName: string;
    readonly failureMessage: string;
    /** The worker, the field `worker` of the entry of a failed round of `@fundusstack/events-server`. */
    readonly name: string;
    readonly intervalMs: number;
    readonly runRound: (context: ApplicationContext) => Promise<"more" | "idle">;
  },
): PollingWorker {
  return startPollingWorker({
    runRound: () =>
      runInSpan(context, { name: input.spanName }, async (logger) => {
        try {
          return await input.runRound({ ...context, logger });
        } catch (error) {
          logger.warn(input.failureMessage, errorFieldsOf(error));
          throw error;
        }
      }).catch(() => "idle" as const),
    intervalMs: input.intervalMs,
    logger: context.logger,
    name: input.name,
  });
}
