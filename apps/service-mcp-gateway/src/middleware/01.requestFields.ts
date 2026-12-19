import { createRequestFieldsMiddleware, readRequestFields, toHttpError } from "@fundusstack/server";
import { defineMiddleware } from "nitro";
import { setRequestLogger } from "../services/setRequestLogger.ts";
import { readApplicationContext } from "../services/readApplicationContext.ts";

/** The request fields and the server span of `@fundusstack/server`. */
const createRequestFields = createRequestFieldsMiddleware({ applicationOf: readApplicationContext });

/**
 * Request fields and trace context: runs every request in its server span,
 * which records method, route, status and duration (also in
 * `http.server.request.duration`), and gives it a logger that adds
 * `traceId` and `spanId` to every entry. The trace ID is the only
 * correlation ID: the request ID the fields carry is neither logged nor
 * returned as `X-Request-Id`; `traceresponse` names the trace. Nothing is
 * logged because a request was handled.
 */
export default defineMiddleware(async (event, next) => {
  const result = await createRequestFields(event, () => {
    const fields = readRequestFields(event);
    if (!fields.isOk) throw toHttpError(fields.error);
    const { trace } = fields.value;
    setRequestLogger(
      event,
      readApplicationContext(event).logger.child({ traceId: trace.traceId, spanId: trace.spanId }),
    );
    return next();
  });
  event.res.headers.delete("x-request-id");
  event.res.errHeaders.delete("x-request-id");
  return result;
});
