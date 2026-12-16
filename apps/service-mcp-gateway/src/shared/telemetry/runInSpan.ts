import type { Logger } from "@fundusstack/core";
import type { Telemetry, TraceContext } from "@fundusstack/server";
import { type Attributes, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";

/**
 * Runs one unit of background work, a round of a background job or the
 * handling of an event, in a span of its own: the root of a new trace, or
 * a child of `parent` (the span of the request that delivered an event).
 * `work` gets a logger that adds `traceId` and `spanId` to every entry. A
 * failure marks the span as an error with `error.type` (the error's name)
 * and is passed on; the span never carries a message.
 */
export async function runInSpan<TResult>(
  context: { readonly telemetry: Telemetry; readonly logger: Logger },
  input: {
    readonly name: string;
    readonly kind?: "internal" | "consumer";
    readonly parent?: TraceContext;
    readonly attributes?: Attributes;
  },
  work: (logger: Logger) => Promise<TResult>,
): Promise<TResult> {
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
  try {
    return await work(context.logger.child({ traceId, spanId }));
  } catch (error) {
    span.setAttribute("error.type", error instanceof Error ? error.name : "_OTHER");
    span.setStatus({ code: SpanStatusCode.ERROR });
    throw error;
  } finally {
    span.end();
  }
}
