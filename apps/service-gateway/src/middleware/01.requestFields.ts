import { createRequestFieldsMiddleware, readRequestFields, toHttpError } from "@fundusstack/server-sdk/http";
import { defineMiddleware } from "nitro";
import { setRequestLogger } from "../services/setRequestLogger.ts";
import { readApplicationContext } from "../services/readApplicationContext.ts";

/** The request fields and the server span of `@fundusstack/server-sdk/http`. */
const createRequestFields = createRequestFieldsMiddleware({ applicationOf: readApplicationContext });

/**
 * Request fields and trace context: runs every request in its server span,
 * which records method, route, status and duration (also in
 * `http.server.request.duration`), and gives it a logger that adds
 * `traceId` and `spanId` to every entry. The trace ID is the only
 * correlation ID: `traceresponse` names the trace, and no response
 * carries `X-Request-Id`. Nothing is
 * logged because a request was handled.
 */
export default defineMiddleware((event, next) =>
  createRequestFields(event, () => {
    const fields = readRequestFields(event);
    if (!fields.isOk) throw toHttpError(fields.error);
    const { trace } = fields.value;
    setRequestLogger(
      event,
      readApplicationContext(event).logger.child({ traceId: trace.traceId, spanId: trace.spanId }),
    );
    return next();
  }),
);
