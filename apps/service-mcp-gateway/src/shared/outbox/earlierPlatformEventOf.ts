import type { FundusEvent } from "@funduslabs/core";

/** A pseudonym (ADR 0015): `psn_` and 26 characters of lowercase Crockford base32. */
const PSEUDONYM_PATTERN = /^psn_[0-9a-hjkmnp-tv-z]{26}$/u;

/**
 * An event of the outbox, in the plain envelope, as fundus-platform 0.2
 * accepts it: its type in the earlier format, `mcp-gateway.server.registered`
 * as `mcp_gateway.server_registered`, the one the earlier manifest
 * declares; a pseudonym as actor marked `pseudonymous`, which the
 * platform SDK 0.2 reads; and `source`, which that SDK's type requires and
 * does not send. Goes with the move to platform 0.7 (FUN-279).
 */
export function earlierPlatformEventOf(event: FundusEvent): FundusEvent {
  const { actor } = event;
  return {
    ...event,
    type: event.type.replace(/^mcp-gateway\.([a-z_]+)\.([a-z_]+)$/u, "mcp_gateway.$1_$2"),
    source: "fundus-mcp-gateway",
    actor:
      actor.type === "user" && PSEUDONYM_PATTERN.test(actor.id ?? "")
        ? { type: "user", id: actor.id, pseudonymous: true }
        : actor,
  };
}
