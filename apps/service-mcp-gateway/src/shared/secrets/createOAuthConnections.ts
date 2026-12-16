import { ok } from "@fundusstack/core";
import {
  createOAuthConnectionClient,
  type OAuthConnectionClient,
  type SecretResolver,
} from "@fundusstack/secrets";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { protectedHostsOf } from "../upstream/protectedHostsOf.ts";
import type { GatewayOAuthClient } from "./interfaces/GatewayOAuthClient.ts";
import type { OAuthConnections } from "./interfaces/OAuthConnections.ts";
import { valueOf } from "./valueOf.ts";

/** Host names of loopback, which `upstream.allowLoopback` admits even where the gateway's own hosts are. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * The OAuth clients of people's connections to target systems, one per
 * tenant: tokens and the secrets of clients are encrypted with the tenant's
 * data key of `storedSecrets`, so `undefined` without `keyManagement` and
 * nobody can connect. The key ring `connections.encryptionKeys`, which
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
): OAuthConnections | undefined {
  const { config, storedSecrets } = context;
  if (storedSecrets === undefined) return undefined;
  const previousKeyRing = config.connections.encryptionKeys;
  const allowLoopback = config.upstream.allowLoopback;
  const protectedHosts = new Set(protectedHostsOf(context).map((host) => host.toLowerCase()));
  const allowedHosts =
    config.connections.allowedHosts === undefined ? undefined : new Set(config.connections.allowedHosts);
  // The gateway's resolver throws its own errors; they pass through the client unchanged.
  const secretResolver: SecretResolver = {
    resolve: async (reference, resolveContext) =>
      ok(await context.secretResolver.resolve(reference, resolveContext)),
  };
  return {
    hasPreviousKeyRing: previousKeyRing !== undefined,
    clientOf: async (tenantId) => {
      const keyRing = await storedSecrets.keyRingOf(tenantId);
      const client = valueOf(
        createOAuthConnectionClient({
          keyRing,
          ...(previousKeyRing === undefined ? {} : { previousKeyRings: [previousKeyRing] }),
          secretResolver,
          authorizationTtl: config.connections.authorizationTtl,
          allowLoopback,
          isAllowedUrl: (url) => {
            const host = url.hostname.replace(/^\[(.*)\]$/u, "$1").toLowerCase();
            if (allowedHosts !== undefined && !allowedHosts.has(host)) return false;
            // Loopback is the one exception `allowLoopback` makes, as for upstream servers.
            return !protectedHosts.has(host) || (allowLoopback && LOOPBACK.has(host));
          },
        }),
      );
      return withGatewayErrors(client);
    },
  };
}

/** The client with the value of every result, its error thrown as the gateway's `FundusError`. */
function withGatewayErrors(client: OAuthConnectionClient): GatewayOAuthClient {
  return {
    discoverOAuthTarget: async (input) => valueOf(await client.discoverOAuthTarget(input)),
    registerClient: async (input) => valueOf(await client.registerClient(input)),
    startAuthorization: (input) => valueOf(client.startAuthorization(input)),
    readAuthorizationState: (input) => valueOf(client.readAuthorizationState(input)),
    completeAuthorization: async (input) => valueOf(await client.completeAuthorization(input)),
    refreshGrant: async (input) => valueOf(await client.refreshGrant(input)),
    revokeGrant: async (input) => valueOf(await client.revokeGrant(input)),
    accessTokenOf: (input) => valueOf(client.accessTokenOf(input)),
    encryptClientSecret: (input) => valueOf(client.encryptClientSecret(input)),
    reEncryptGrant: (input) => valueOf(client.reEncryptGrant(input)),
    reEncryptClientSecret: (input) => valueOf(client.reEncryptClientSecret(input)),
  };
}
