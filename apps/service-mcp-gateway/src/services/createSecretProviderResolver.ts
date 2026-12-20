import { err, type IError, type IResult, type ILogger, ok } from "@fundusstack/core";
import type { IServiceCredentials } from "@fundusstack/platform-sdk";
import { createSecretProviderClient, SECRET_PROVIDER_AUDIENCE } from "@fundusstack/secrets";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { ISecretProviderResolver } from "../interfaces/ISecretProviderResolver.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { createInternalMtlsFetch } from "./createInternalMtlsFetch.ts";
import { rejectedValueOf } from "./rejectedValueOf.ts";

/**
 * The client of the secret provider of `secretProvider`, which resolves
 * every `vault://` reference of a server credential over the provider's
 * HTTP contract. Each request authenticates with the gateway's own token
 * for the tenant of the reference, from which the provider takes the
 * tenant. An `https` provider is called over mutual TLS with the
 * certificate of `http.tls`, as a provider inside an installation with
 * mutual TLS refuses a request without a client certificate of the
 * installation; an `http` one with the global `fetch`. Without
 * `secretProvider` every reference is `secret_provider_missing`. No value
 * is cached: a reference is resolved for each operation that asks for it.
 *
 * @param input - The configuration, the gateway's credentials and the logger.
 * @returns The resolver, or `invalid_config` for an unusable address or TLS files that cannot be read.
 */
export function createSecretProviderResolver(input: {
  readonly config: IGatewayConfig;
  readonly serviceCredentials: Pick<IServiceCredentials, "forTenant">;
  readonly logger: ILogger;
}): IResult<ISecretProviderResolver, IError<"invalid_config">> {
  const { config, serviceCredentials, logger } = input;
  const address = config.secretProvider?.address;
  const mtls = address === undefined ? ok(undefined) : createInternalMtlsFetch({ config, address, logger });
  if (!mtls.isOk) return mtls;
  const client = mtls.value;
  const resolver = createSecretProviderClient({
    address,
    timeout: config.secretProvider?.timeout,
    // Cached by the credentials until shortly before it expires; its audience is the secret provider's (FUN-147).
    token: async ({ tenantId }) => {
      const credential = await serviceCredentials
        .forTenant(tenantId, { audience: SECRET_PROVIDER_AUDIENCE })
        .credential();
      return rejectedValueOf(credential.isOk ? credential : err(requestErrorOfStack(credential.error))).token;
    },
    ...(client === undefined ? {} : { fetch: (url, init) => client.fetch(url, init) }),
  });
  if (!resolver.isOk) return resolver;
  return ok({ ...resolver.value, close: async () => client?.close() });
}
