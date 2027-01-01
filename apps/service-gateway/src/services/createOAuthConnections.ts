import { err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { createOAuthConnectionClient, type IOAuthWayOut } from "@fundusstack/server-sdk/secrets";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IOAuthConnections } from "../interfaces/IOAuthConnections.ts";
import type { IOAuthWayOutCode } from "../interfaces/IOAuthWayOutCode.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * The OAuth clients of people's connections to target systems, one per
 * tenant: tokens and the secrets of clients are encrypted with the tenant's
 * data key of `tenantKeys`. The key ring `connections.encryptionKeys`, which
 * encrypted them before, only decrypts until the start has moved its
 * ciphertexts to the data keys. Every call to an authorisation server
 * (metadata, registration, tokens, revocation) goes through the way out for
 * the tenant, which refuses internal addresses (policy § 9.5 (6)); the
 * client's own rules (HTTPS, no internal host) still apply, and
 * `upstream.isHttpAllowed` lets it call loopback over plain HTTP, for tests.
 *
 * @param context - The configuration, logger, secret resolver, data keys and way out of the application.
 * @returns The connections, whose `clientOf` creates the client of a tenant.
 */
export function createOAuthConnections(
  context: Pick<IApplicationContext, "config" | "logger" | "secretResolver" | "tenantKeys" | "wayOut">,
): IOAuthConnections {
  const { config, tenantKeys } = context;
  const previousKeyRing = config.connections.encryptionKeys;
  return {
    hasPreviousKeyRing: previousKeyRing !== undefined,
    clientOf: async (tenantId) => {
      const keyRing = await tenantKeys.keyRingOf(tenantId);
      if (!keyRing.isOk) return keyRing;
      const client = createOAuthConnectionClient({
        keyRing: keyRing.value,
        ...(previousKeyRing === undefined ? {} : { previousKeyRings: [previousKeyRing] }),
        secretResolver: context.secretResolver,
        authorizationTtl: config.connections.authorizationTtl,
        isLoopbackAllowed: config.upstream.isHttpAllowed,
        wayOut: oauthWayOutOf(context, tenantId),
        // The way out decides which addresses are reached.
        isAllowedUrl: () => true,
      });
      return client.isOk ? client : err(requestErrorOfStack(client.error));
    },
  };
}

/**
 * The way out for the OAuth client of a tenant. A refused address, also a
 * blocked one, is `outbound_address_forbidden`, which the client reports as
 * `oauth_url_forbidden`; every other failure is `oauth_target_unavailable`,
 * and one of the way out itself is logged.
 */
function oauthWayOutOf(
  context: Pick<IApplicationContext, "wayOut" | "logger">,
  tenantId: string,
): IOAuthWayOut {
  const send = context.wayOut.fetchFor(tenantId);
  return async (url, init): Promise<IResult<Response, IError<IOAuthWayOutCode>>> => {
    const answer = await send(url, init);
    if (answer.isOk) return ok(answer.value);
    const { code, detail } = answer.error;
    if (code === "outbound_address_forbidden" || code === "outbound_address_blocked") {
      return err({ code: "outbound_address_forbidden", detail, cause: answer.error });
    }
    // The way out's own refusals carry no cause; a call that never reached it carries what failed.
    if (code !== "bad_gateway" || answer.error.cause !== undefined) {
      context.logger.warn("way out unavailable", { code });
    }
    return err({
      code: "oauth_target_unavailable",
      detail: "The target could not be reached.",
      cause: answer.error,
    });
  };
}
