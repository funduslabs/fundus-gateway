import { toHttpError } from "@fundusstack/server-sdk/http";
import { isAuthorizedPeer } from "@fundusstack/server-sdk/mtls";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "./readApplicationContext.ts";

/** What a peer without a client certificate may still ask: the health checks of the kubelet. */
const HEALTH_PATHS: ReadonlySet<string> = new Set([
  "/api/mcp-gateway/v1/health/live",
  "/api/mcp-gateway/v1/health/ready",
]);

/**
 * The platform's deliveries of its events: the platform posts to an
 * internal subscriber without a client certificate, and the route verifies
 * the Standard Webhooks signature of `platform.webhookSecret` before it
 * reads anything else.
 */
const PLATFORM_WEBHOOK_PATH = "/api/mcp-gateway/v1/webhooks/platform";

/**
 * Mutual TLS inside the installation: with `http.tls` every request is
 * `403` `forbidden` unless its connection presented a client certificate
 * of the internal authority, such as the one of `service-gateway` or
 * `service-platform`. Without one only `GET` and `HEAD` of
 * `/api/mcp-gateway/v1/health/live` and `…/health/ready` go on, so that the kubelet can probe
 * the gateway, and `POST` of the platform's webhook, which is signed. The
 * TLS handshake itself lets such a connection in only for that reason.
 * Without `http.tls` the gateway serves plain HTTP and every request goes
 * on. It returns the error, which h3 answers like a thrown one.
 *
 * @param event - The request.
 * @param next - The rest of the middleware chain and the route.
 * @returns The response of `next`, or the `403` error.
 */
export const peerCertificateMiddleware: Middleware = async (event, next) => {
  if (readApplicationContext(event).config.http.tls === undefined) return next();
  const { pathname } = event.url;
  const { method } = event.req;
  const isProbe = HEALTH_PATHS.has(pathname) && ["GET", "HEAD"].includes(method);
  const isPlatformWebhook = pathname === PLATFORM_WEBHOOK_PATH && method === "POST";
  if (isProbe || isPlatformWebhook || isAuthorizedPeer(event.req.runtime?.node?.req.socket)) return next();
  return toHttpError({ code: "forbidden", detail: "A client certificate of the installation is required." });
};
