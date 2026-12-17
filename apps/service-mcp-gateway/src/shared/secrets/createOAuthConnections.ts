import { err } from "@fundusstack/core";
import { createOAuthConnectionClient } from "@fundusstack/secrets";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { protectedHostsOf } from "../upstream/protectedHostsOf.ts";
import type { OAuthConnections } from "./interfaces/OAuthConnections.ts";
import { requestErrorOfStack } from "../results/requestErrorOfStack.ts";

/** Host names of loopback, which `upstream.allowLoopback` admits even where the gateway's own hosts are. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * The OAuth clients of people's connections to target systems, one per
 * tenant: tokens and the secrets of clients are encrypted with the tenant's
 * data key of `storedSecrets`. The key ring `connections.encryptionKeys`, which
 * encrypted them before, only decrypts until the start has moved its
 * ciphertexts to the data keys. The egress policy refuses the gateway's own
 * hosts by name and, with `connections.allowedHosts`, any host not listed,
 * on top of the client's own rules (HTTPS, no internal address);
 * `upstream.allowLoopback` allows loopback for development and tests, as it
 * does for upstream servers, and nothing else of the gateway's own hosts.
 */
export function createOAuthConnections(
  context: Pick<
    ApplicationContext,
    "config" | "database" | "valkey" | "erasureJournalDatabase" | "secretResolver" | "storedSecrets"
  >,
): OAuthConnections {
  const { config, storedSecrets } = context;
  const previousKeyRing = config.connections.encryptionKeys;
  const allowLoopback = config.upstream.allowLoopback;
  const protectedHosts = new Set(protectedHostsOf(context).map((host) => host.toLowerCase()));
  const allowedHosts =
    config.connections.allowedHosts === undefined ? undefined : new Set(config.connections.allowedHosts);
  return {
    hasPreviousKeyRing: previousKeyRing !== undefined,
    clientOf: async (tenantId) => {
      const keyRing = await storedSecrets.keyRingOf(tenantId);
      if (!keyRing.isOk) return keyRing;
      const client = createOAuthConnectionClient({
        keyRing: keyRing.value,
        ...(previousKeyRing === undefined ? {} : { previousKeyRings: [previousKeyRing] }),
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
      return client.isOk ? client : err(requestErrorOfStack(client.error));
    },
  };
}
