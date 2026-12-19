import { err, type IResult, ok } from "@fundusstack/core";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/** The two media types of a Streamable HTTP answer. */
const JSON_TYPE = "application/json";
const STREAM_TYPE = "text/event-stream";

/**
 * How one JSON-RPC response is written. MCP 2026-07-28 requires a client
 * to accept both `application/json` and `text/event-stream` (`406` `-32600`
 * otherwise) and lets the server choose: a single response is JSON unless
 * the client weights event streams higher (`q`); a response with messages
 * before it is always a stream.
 *
 * @param accept - The request's `Accept` header, or null without one.
 * @returns `json` or `stream` for a single response, or the `not_acceptable` error.
 */
export function negotiateMcpResponse(accept: string | null): IResult<"json" | "stream", IMcpError> {
  const json = qualityOf(accept ?? "", JSON_TYPE);
  const stream = qualityOf(accept ?? "", STREAM_TYPE);
  if (json === 0 || stream === 0) {
    return err(
      mcpError({
        code: MCP_ERROR_CODES.invalidRequest,
        reason: "not_acceptable",
        message: `Accept must list ${JSON_TYPE} and ${STREAM_TYPE}.`,
      }),
    );
  }
  return ok(stream > json ? "stream" : "json");
}

/** The `q` an `Accept` header gives a media type through its most specific range; `0` when none matches. */
function qualityOf(accept: string, mediaType: string): number {
  const [type] = mediaType.split("/");
  let best = { specificity: -1, quality: 0 };
  for (const range of accept.split(",")) {
    const [essence = "", ...parameters] = range.split(";").map((part) => part.trim().toLowerCase());
    const specificity =
      essence === mediaType ? 2 : essence === `${type}/*` ? 1 : essence === "*/*" ? 0 : undefined;
    if (specificity === undefined || specificity < best.specificity) continue;
    const q = parameters.find((parameter) => parameter.startsWith("q="))?.slice(2);
    const quality = q === undefined ? 1 : Number(q);
    best = { specificity, quality: Number.isFinite(quality) ? Math.min(Math.max(quality, 0), 1) : 0 };
  }
  return best.quality;
}
