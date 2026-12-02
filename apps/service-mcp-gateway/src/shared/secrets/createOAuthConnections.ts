import { createOAuthConnectionClient, type OAuthConnectionClient } from "@funduslabs/secrets";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { protectedHostsOf } from "../upstream/protectedHostsOf.ts";

/** Host names of loopback, which `upstream.allowLoopback` admits even where the gateway's own hosts are. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * The OAuth client of people's connections to target systems (ADR 0025),
 * with the key ring of `connections.encryptionKeys`; `undefined` without
 * one, so nobody can connect. Its egress policy refuses the gateway's own
 * hosts by name (ADR 0002 §6.4) and, with `connections.allowedHosts`, any
 * host not listed, on top of the client's own rules (HTTPS, no internal
 * address); `upstream.allowLoopback` allows loopback for development and
 * tests, as it does for upstream servers, and nothing else of the gateway's
 * own hosts.
 */
export function createOAuthConnections(
  context: Pick<
    ApplicationContext,
    "config" | "database" | "valkey" | "erasureJournalDatabase" | "secretResolver"
  >,
): OAuthConnectionClient | undefined {
  const { config } = context;
  const keyRing = config.connections.encryptionKeys;
  if (keyRing === undefined) return undefined;
  const allowLoopback = config.upstream.allowLoopback;
  const protectedHosts = new Set(protectedHostsOf(context).map((host) => host.toLowerCase()));
  const allowedHosts =
    config.connections.allowedHosts === undefined ? undefined : new Set(config.connections.allowedHosts);
  return createOAuthConnectionClient({
    keyRing,
    secretResolver: context.secretResolver,
    authorizationTtl: config.connections.authorizationTtl,
    allowLoopback,
    isAllowedUrl: (url) => {
      const host = url.hostname.replace(/^\[(.*)\]$/u, "$1").toLowerCase();
      if (allowedHosts !== undefined && !allowedHosts.has(host)) return false;
      // Loopback is the one exception `allowLoopback` makes, as for upstream servers.
      return !protectedHosts.has(host) || (allowLoopback && LOOPBACK.has(host));
    },
  });
}
