import { FundusError } from "@fundusstack/core";

/** `409` `server_prefix_taken`: another server of the tenant has the prefix. */
export function serverPrefixTaken(): FundusError {
  return new FundusError("server_prefix_taken", "Another server of this tenant has this prefix.", {
    status: 409,
    details: { source: { pointer: "/data/attributes/prefix" } },
  });
}
