import { slug } from "@funduslabs/mcp-gateway-contracts";

/**
 * The URL of a request as its caller sent it to the tenant origin: the
 * platform proxy strips `/api/mcp-gateway` before it forwards (.docs/api.md
 * §1), so links the gateway answers with (`links.next`) get it back.
 */
export function publicUrlOf(url: URL): URL {
  const publicUrl = new URL(url);
  publicUrl.pathname = `/api/${slug}${url.pathname}`;
  return publicUrl;
}
