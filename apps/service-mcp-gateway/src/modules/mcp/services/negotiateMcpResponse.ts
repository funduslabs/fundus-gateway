import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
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
  let best = { specificity: -1, quality: 0 };
  for (const range of accept.split(",")) {
    const [essence = "", ...parameters] = range.split(";").map((part) => part.trim().toLowerCase());
    const specificity = specificityOf(essence, mediaType);
    if (specificity === undefined || specificity < best.specificity) continue;
    best = { specificity, quality: rangeQualityOf(parameters) };
  }
  return best.quality;
}

/**
 * How specifically a media range of an `Accept` header matches a media type.
 *
 * @param essence - The range without its parameters, in lower case.
 * @param mediaType - The media type.
 * @returns `2` for the type itself, `1` for its type wildcard, `0` for the full wildcard, `undefined` when it does not match.
 */
function specificityOf(essence: string, mediaType: string): number | undefined {
  const [type] = mediaType.split("/");
  if (essence === mediaType) return 2;
  if (essence === `${type}/*`) return 1;
  if (essence === "*/*") return 0;
  return undefined;
}

/**
 * The `q` of a media range, clamped to 0..1; `1` without one, `0` when it is not a number.
 *
 * @param parameters - The range's parameters, trimmed and in lower case.
 * @returns The quality.
 */
function rangeQualityOf(parameters: readonly string[]): number {
  const q = parameters.find((parameter) => parameter.startsWith("q="))?.slice(2);
  const quality = q === undefined ? 1 : Number(q);
  return Number.isFinite(quality) ? Math.min(Math.max(quality, 0), 1) : 0;
}
