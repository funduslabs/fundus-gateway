import { type IError, type IResult, ok } from "@fundusstack/core";
import type { ISecretResolver } from "@fundusstack/secrets";
import { createAzureKeyVaultSecretProvider } from "@fundusstack/secrets-azure-key-vault";
import { createVaultSecretProvider } from "@fundusstack/secrets-vault";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { createStaticSecretProviders } from "./createStaticSecretProviders.ts";
import { createGatewaySecretResolver } from "./createGatewaySecretResolver.ts";
import type { IGatewaySecretProviders } from "../interfaces/IGatewaySecretProviders.ts";
import type { ISecretScheme } from "../interfaces/ISecretScheme.ts";

/**
 * The secret providers of `secrets`: Vault and Azure Key Vault when
 * configured, and the `static` entries for the schemes neither serves (the
 * configuration schema refuses a `static` entry of a served scheme).
 *
 * @param config - The gateway's configuration.
 * @returns The provider of each served scheme.
 */
function providersOf(config: IGatewayConfig): IGatewaySecretProviders {
  const { vault: vaultConfig, azureKeyVault } = config.secrets;
  const vault = vaultConfig === undefined ? undefined : createVaultSecretProvider(vaultConfig);
  const azure = azureKeyVault === undefined ? undefined : createAzureKeyVaultSecretProvider(azureKeyVault);
  return {
    ...createStaticSecretProviders(config),
    ...(vault === undefined ? {} : { vault: (reference, context) => vault.resolve(reference, context) }),
    ...(azure === undefined ? {} : { azkv: (reference, context) => azure.resolve(reference, context) }),
  };
}

/**
 * The schemes the providers serve.
 *
 * @param providers - The provider of each served scheme.
 * @returns `vault` and `azkv` where a provider serves them.
 */
function schemesOf(providers: IGatewaySecretProviders): ISecretScheme[] {
  return [
    ...(providers.vault === undefined ? [] : ["vault" as const]),
    ...(providers.azkv === undefined ? [] : ["azkv" as const]),
  ];
}

/**
 * The secret providers of the gateway from `secrets` of its configuration: HashiCorp Vault and Azure Key Vault when
 * configured, and the `static` entries, one provider per scheme (the
 * configuration schema refuses a `static` entry of a served scheme).
 * Nothing connects yet. A reference is resolved for each operation that
 * asks for it, and its value held only by that operation.
 *
 * @param config - The gateway's configuration and its `secrets`.
 * @returns The resolver of every provider and the served schemes, or the resolver's error.
 */
export function createGatewaySecrets(
  config: IGatewayConfig,
): IResult<
  { readonly secretResolver: ISecretResolver; readonly secretSchemes: readonly ISecretScheme[] },
  IError
> {
  const providers = providersOf(config);
  // Temporary until FUN-220: @fundusstack/secrets 0.11 removed createSecretResolver.
  return ok({ secretResolver: createGatewaySecretResolver(providers), secretSchemes: schemesOf(providers) });
}
