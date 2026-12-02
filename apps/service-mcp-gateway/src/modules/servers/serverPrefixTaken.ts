import { FundusError } from "@funduslabs/core";

/** `409` `server_prefix_taken`: another server of the tenant has the prefix (ADR 0002 §3.2). */
export function serverPrefixTaken(): FundusError {
  return new FundusError("server_prefix_taken", "Another server of this tenant has this prefix.", {
    status: 409,
    details: { source: { pointer: "/data/attributes/prefix" } },
  });
}
