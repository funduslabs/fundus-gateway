import { FundusError } from "@fundusstack/core";
import type { Middleware } from "nitro/h3";

/**
 * Route middleware of a command that confirms what the caller read: an
 * `If-Match` with one exact `ETag` is required (`428` without one) and `*`
 * is refused (`412`). It comes before `idempotency(...)`, so a replay
 * never stands in for the confirmation.
 */
export function exactIfMatch(): Middleware {
  return (event) => {
    const ifMatch = event.req.headers.get("if-match")?.trim();
    if (ifMatch === undefined || ifMatch === "") {
      throw new FundusError("precondition_required", "If-Match is required.", {
        status: 428,
        details: { source: { header: "If-Match" } },
      });
    }
    if (ifMatch === "*") {
      throw new FundusError("precondition_failed", "If-Match must name the ETag that was read, not *.", {
        status: 412,
        details: { source: { header: "If-Match" } },
      });
    }
  };
}
