import { SLUG } from "@fundusstack/mcp-gateway-contracts";

/**
 * The URL of a request as its caller sent it to the tenant origin, below
 * `/api/mcp-gateway`, so links the gateway answers with (`links.next`)
 * work for the caller; a path without the prefix, as the proxy of
 * `fundus-platform` 0.2 forwards it, gets it back.
 *
 * @param url - The URL of the request as the gateway received it.
 * @returns A copy of the URL whose path starts with `/api/mcp-gateway/`.
 */
export function publicUrlOf(url: URL): URL {
  const publicUrl = new URL(url);
  const prefix = `/api/${SLUG}`;
  if (!url.pathname.startsWith(`${prefix}/`)) publicUrl.pathname = `${prefix}${url.pathname}`;
  return publicUrl;
}
