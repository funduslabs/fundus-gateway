import { createSecretResolver, type SecretResolver, type SecretScheme } from "@funduslabs/secrets";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { createStaticSecretProviders } from "./createStaticSecretProviders.ts";

/**
 * The secret resolver of the gateway, from the providers configured in
 * `secrets` (ADR 0019), and the schemes they resolve. Resolved values are
 * held only by the request that asked for them.
 */
export function createGatewaySecrets(config: GatewayConfig): {
  readonly secretResolver: SecretResolver;
  readonly secretSchemes: readonly SecretScheme[];
} {
  const providers = createStaticSecretProviders(config);
  return {
    secretResolver: createSecretResolver(providers),
    secretSchemes: providers.map((provider) => provider.scheme),
  };
}
