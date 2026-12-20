import { err, type IError, type IResult } from "@fundusstack/core";
import type { IServiceCredentials } from "@fundusstack/platform-sdk";
import {
  createSecretProviderClient,
  type ISecretResolver,
  SECRET_PROVIDER_AUDIENCE,
} from "@fundusstack/secrets";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { rejectedValueOf } from "./rejectedValueOf.ts";

/**
 * The client of the secret provider of `secretProvider`, which resolves
 * every `vault://` reference of a server credential over the provider's
 * HTTP contract. Each request authenticates with the gateway's own token
 * for the tenant of the reference, from which the provider takes the
 * tenant. Without `secretProvider` every reference is
 * `secret_provider_missing`. Nothing connects yet, and no value is cached:
 * a reference is resolved for each operation that asks for it.
 *
 * @param input - The configuration and the gateway's credentials.
 * @returns The resolver, or `invalid_config` for an unusable address.
 */
export function createSecretProviderResolver(input: {
  readonly config: IGatewayConfig;
  readonly serviceCredentials: Pick<IServiceCredentials, "forTenant">;
}): IResult<ISecretResolver, IError<"invalid_config">> {
  const { config, serviceCredentials } = input;
  return createSecretProviderClient({
    address: config.secretProvider?.address,
    timeout: config.secretProvider?.timeout,
    // Cached by the credentials until shortly before it expires; its audience is the secret provider's (FUN-147).
    token: async ({ tenantId }) => {
      const credential = await serviceCredentials
        .forTenant(tenantId, { audience: SECRET_PROVIDER_AUDIENCE })
        .credential();
      return rejectedValueOf(credential.isOk ? credential : err(requestErrorOfStack(credential.error))).token;
    },
  });
}
