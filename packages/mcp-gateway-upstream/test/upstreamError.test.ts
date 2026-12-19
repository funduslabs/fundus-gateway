import { upstreamError, UPSTREAM_ERROR_CODES } from "@fundusstack/mcp-gateway-upstream";
import { describe, expect, it } from "vitest";

describe("upstream errors", () => {
  it("give each code its status: 502 for answers, 504 for silence, 499 for a cancelled request", () => {
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.httpError, detail: "x" }).status).toBe(502);
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.timedOut, detail: "x" }).status).toBe(504);
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.cancelled, detail: "x" }).status).toBe(499);
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.addressForbidden, detail: "x" }).status).toBe(400);
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.guardUnavailable, detail: "x" }).status).toBe(503);
    expect(upstreamError({ code: "internal", detail: "x" }).status).toBe(500);
  });

  it("keep details and cause only when given", () => {
    const cause = new Error("reset");
    expect(upstreamError({ code: UPSTREAM_ERROR_CODES.unreachable, detail: "Unreachable." })).toEqual({
      code: "upstream_unreachable",
      detail: "Unreachable.",
      status: 502,
    });
    expect(
      upstreamError({
        code: UPSTREAM_ERROR_CODES.responseTooLarge,
        detail: "Too large.",
        details: { maxResponseBytes: 10 },
        cause,
      }),
    ).toEqual({
      code: "upstream_response_too_large",
      detail: "Too large.",
      status: 502,
      details: { maxResponseBytes: 10 },
      cause,
    });
  });
});
