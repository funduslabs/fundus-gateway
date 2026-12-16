import { FundusError } from "@fundusstack/core";

/** `409` `virtual_server_slug_taken`: another virtual server of the tenant has the slug. */
export function virtualServerSlugTaken(): FundusError {
  return new FundusError(
    "virtual_server_slug_taken",
    "Another virtual server of this tenant has this slug.",
    {
      status: 409,
      details: { source: { pointer: "/data/attributes/slug" } },
    },
  );
}
