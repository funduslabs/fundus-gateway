import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `virtual_server_slug_taken`: another virtual server of the tenant has the slug.
 *
 * @returns The request error, pointing at the slug in the request document.
 */
export function virtualServerSlugTaken(): IRequestError {
  return {
    code: "virtual_server_slug_taken",
    detail: "Another virtual server of this tenant has this slug.",
    source: { pointer: "/data/attributes/slug" },
  };
}
