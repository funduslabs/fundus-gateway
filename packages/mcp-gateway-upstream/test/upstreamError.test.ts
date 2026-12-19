import { upstreamError, UPSTREAM_ERROR_CODES } from "@fundusstack/mcp-gateway-upstream";
import { describe, expect, it } from "vitest";

describe("upstream errors", () => {
  it("give each code its status: 502 for answers, 504 for silence, 499 for a cancelled request", () => {
    expect(upstreamError(UPSTREAM_ERROR_CODES.httpError, "x").status).toBe(502);
    expect(upstreamError(UPSTREAM_ERROR_CODES.timedOut, "x").status).toBe(504);
    expect(upstreamError(UPSTREAM_ERROR_CODES.cancelled, "x").status).toBe(499);
    expect(upstreamError(UPSTREAM_ERROR_CODES.addressForbidden, "x").status).toBe(400);
    expect(upstreamError(UPSTREAM_ERROR_CODES.guardUnavailable, "x").status).toBe(503);
    expect(upstreamError("internal", "x").status).toBe(500);
  });

  it("keep details and cause only when given", () => {
    const cause = new Error("reset");
    expect(upstreamError(UPSTREAM_ERROR_CODES.unreachable, "Unreachable.")).toEqual({
      code: "upstream_unreachable",
      detail: "Unreachable.",
      status: 502,
    });
    expect(
      upstreamError(UPSTREAM_ERROR_CODES.responseTooLarge, "Too large.", { maxResponseBytes: 10 }, cause),
    ).toEqual({
      code: "upstream_response_too_large",
      detail: "Too large.",
      status: 502,
      details: { maxResponseBytes: 10 },
      cause,
    });
  });
});
