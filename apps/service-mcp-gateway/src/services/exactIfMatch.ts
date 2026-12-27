import { toHttpError } from "@fundusstack/server-sdk/http";
import type { Middleware } from "nitro/h3";

/**
 * Route middleware of a command that confirms what the caller read: an
 * `If-Match` with one exact `ETag` is required (`428` without one) and `*`
 * is refused (`412`). It comes before `idempotency(...)`, so a replay
 * never stands in for the confirmation. It returns the error, which h3
 * answers like a thrown one.
 *
 * @returns The middleware, which answers `428` or `412` and lets any other `If-Match` pass.
 */
export function exactIfMatch(): Middleware {
  return (event) => {
    const ifMatch = event.req.headers.get("if-match")?.trim();
    if (ifMatch === undefined || ifMatch === "") {
      return toHttpError({
        code: "precondition_required",
        detail: "If-Match is required.",
        source: { header: "If-Match" },
      });
    }
    if (ifMatch === "*") {
      return toHttpError({
        code: "precondition_failed",
        detail: "If-Match must name the ETag that was read, not *.",
        source: { header: "If-Match" },
      });
    }
    return undefined;
  };
}
