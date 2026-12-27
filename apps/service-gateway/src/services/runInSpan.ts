import { attempt, err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { ILogger } from "@fundusstack/platform-sdk/core";
import type { ITelemetry, ITraceContext } from "@fundusstack/server-sdk/http";
import { type Attributes, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";

/**
 * Runs one unit of background work, a round of a background job or the
 * handling of an event, in a span of its own: the root of a new trace, or
 * a child of `parent` (the span of the request that delivered an event).
 * `work` gets a logger that adds `traceId` and `spanId` to every entry. A
 * failed result marks the span as an error with `error.type` (the error's
 * code) and is passed on; what the work throws in a library it calls is the
 * cause of a `500` `internal`. The span never carries a message.
 *
 * @param context - The telemetry whose tracer starts the span and the logger the work's logger derives from.
 * @param input - The span's name, its kind (`internal` by default), the optional parent and attributes.
 * @param work - The work, given the logger that names the span.
 * @returns The work's result, or `internal` for what it threw.
 */
export async function runInSpan<TValue, TError extends IRequestError>(
  context: { readonly telemetry: ITelemetry; readonly logger: ILogger },
  input: {
    readonly name: string;
    readonly kind?: "internal" | "consumer";
    readonly parent?: ITraceContext;
    readonly attributes?: Attributes;
  },
  work: (logger: ILogger) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  const parentContext =
    input.parent === undefined
      ? ROOT_CONTEXT
      : trace.setSpanContext(ROOT_CONTEXT, {
          traceId: input.parent.traceId,
          spanId: input.parent.spanId,
          traceFlags: Number.parseInt(input.parent.flags, 16),
        });
  const span = context.telemetry.tracer.startSpan(
    input.name,
    {
      kind: input.kind === "consumer" ? SpanKind.CONSUMER : SpanKind.INTERNAL,
      ...(input.attributes === undefined ? {} : { attributes: input.attributes }),
    },
    parentContext,
  );
  const { traceId, spanId } = span.spanContext();
  const ran = await attempt(() => work(context.logger.child({ traceId, spanId })));
  const result = ran.isOk ? ran.value : err(requestErrorOf(ran.error));
  if (!result.isOk) {
    span.setAttribute("error.type", result.error.code);
    span.setStatus({ code: SpanStatusCode.ERROR });
  }
  span.end();
  return result;
}
