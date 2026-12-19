import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import type { H3Event } from "nitro";

/** The prefix of every operation of the API (§ 8.2 (1)). */
const API_PREFIX = `/api/${SLUG}`;

/**
 * Gives a request the platform proxy forwarded without `/api/mcp-gateway`
 * (`/v1/…`) its path back before it is routed, so each operation has one
 * route, below `/api/mcp-gateway/v1/`. The proxy of `fundus-platform` 0.2
 * strips the prefix; `service-gateway` (FUN-127) forwards the path as sent.
 *
 * @param event - The request, whose URL is changed in place when its path starts with `/v1/`.
 */
export function restoreApiPrefix(event: H3Event): void {
  if (event.url.pathname.startsWith("/v1/"))
    Object.assign(event.url, { pathname: `${API_PREFIX}${event.url.pathname}` });
}
