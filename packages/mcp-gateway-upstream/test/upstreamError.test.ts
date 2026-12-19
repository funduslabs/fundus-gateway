import { upstreamError, upstreamErrorCodes } from "@fundusstack/mcp-gateway-upstream";
import { describe, expect, it } from "vitest";

describe("upstream errors", () => {
  it("give each code its status: 502 for answers, 504 for silence, 499 for a cancelled request", () => {
    expect(upstreamError(upstreamErrorCodes.httpError, "x").status).toBe(502);
    expect(upstreamError(upstreamErrorCodes.timedOut, "x").status).toBe(504);
    expect(upstreamError(upstreamErrorCodes.cancelled, "x").status).toBe(499);
    expect(upstreamError(upstreamErrorCodes.addressForbidden, "x").status).toBe(400);
    expect(upstreamError(upstreamErrorCodes.guardUnavailable, "x").status).toBe(503);
    expect(upstreamError("internal", "x").status).toBe(500);
  });

  it("keep details and cause only when given", () => {
    const cause = new Error("reset");
    expect(upstreamError(upstreamErrorCodes.unreachable, "Unreachable.")).toEqual({
      code: "upstream_unreachable",
      detail: "Unreachable.",
      status: 502,
    });
    expect(
      upstreamError(upstreamErrorCodes.responseTooLarge, "Too large.", { maxResponseBytes: 10 }, cause),
    ).toEqual({
      code: "upstream_response_too_large",
      detail: "Too large.",
      status: 502,
      details: { maxResponseBytes: 10 },
      cause,
    });
  });
});
