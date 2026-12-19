import { err, type IError, type IResult, type Logger, ok } from "@fundusstack/core";
import {
  type AnySecretProvider,
  createSecretResolver,
  formatSecretReference,
  parseSecretReference,
  type SecretResolveContext,
  type SecretResolver,
  type SecretScheme,
  type VaultSecretReference,
} from "@fundusstack/secrets";
import { createAzureKeyVaultSecretProvider } from "@fundusstack/secrets-azure-key-vault";
import { createVaultSecretProvider, type VaultSecretProvider } from "@fundusstack/secrets-vault";
import type { RequestError } from "@fundusstack/server";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { createStaticSecretProviders } from "./createStaticSecretProviders.ts";
import { acquireDynamicSecret } from "./acquireDynamicSecret.ts";
import type { IAcquiredSecret } from "../interfaces/IAcquiredSecret.ts";
import type { ISecretSource } from "../interfaces/ISecretSource.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/** Time a lease may be held past the longest upstream operation, for the steps around it. */
const LEASE_LIMIT_MARGIN_MS = 30_000;

/**
 * The secret providers of `secrets`: Vault and Azure Key Vault when configured, and one per scheme of the `static` entries.
 *
 * @param config - The gateway's configuration.
 * @returns The Vault provider, if configured, and all providers.
 */
function providersOf(config: IGatewayConfig): {
  readonly vault: VaultSecretProvider | undefined;
  readonly providers: AnySecretProvider[];
} {
  const { vault: vaultConfig, azureKeyVault } = config.secrets;
  const vault = vaultConfig === undefined ? undefined : createVaultSecretProvider(vaultConfig);
  return {
    vault,
    providers: [
      ...(vault === undefined ? [] : [vault]),
      ...(azureKeyVault === undefined ? [] : [createAzureKeyVaultSecretProvider(azureKeyVault)]),
      ...createStaticSecretProviders(config),
    ],
  };
}

/**
 * Resolves a stored secret, held only by the operation that asked for it.
 *
 * @param resolver - The resolver of every provider.
 * @param reference - The reference.
 * @param context - The caller's tenant and signal.
 * @returns The value with a release that does nothing, or the resolver's error.
 */
async function acquireStored(
  resolver: SecretResolver,
  reference: string,
  context: SecretResolveContext,
): Promise<IResult<IAcquiredSecret, RequestError>> {
  const resolved = await resolver.resolve(reference, context);
  if (!resolved.isOk) return err(requestErrorOfStack(resolved.error));
  return ok({ value: resolved.value.value, release: async () => {} });
}

/**
 * The parsed reference when it names a `dynamic` Vault mount.
 *
 * @param reference - The reference as written.
 * @param dynamicMounts - The names of the `dynamic` Vault mounts.
 * @returns The parsed reference, or `undefined` for any other reference.
 */
function dynamicReferenceOf(
  reference: string,
  dynamicMounts: ReadonlySet<string>,
): VaultSecretReference | undefined {
  const parsed = parseSecretReference(reference);
  return parsed?.scheme === "vault" && dynamicMounts.has(parsed.mount) ? parsed : undefined;
}

/**
 * The resolver of stored secrets only (an OAuth client's secret, for one):
 * resolving a dynamic mount would issue a lease nothing revokes.
 *
 * @param resolver - The resolver of every provider.
 * @param dynamicMounts - The names of the `dynamic` Vault mounts.
 * @returns The resolver that refuses a dynamic secret.
 */
function storedOnly(resolver: SecretResolver, dynamicMounts: ReadonlySet<string>): SecretResolver {
  return {
    resolve: async (reference, context) => {
      const text = typeof reference === "string" ? reference : formatSecretReference(reference);
      if (dynamicReferenceOf(text, dynamicMounts) !== undefined) {
        return err({
          code: "secret_kind_mismatch",
          detail: `${text} names a dynamic secret; only a stored secret can be resolved here.`,
        });
      }
      return resolver.resolve(reference, context);
    },
  };
}

/**
 * The secret providers of the gateway from `secrets` of its configuration: HashiCorp Vault and Azure Key Vault when
 * configured, and the `static` entries, one provider per scheme (the
 * configuration schema refuses a `static` entry of a served scheme).
 * Nothing connects yet. A reference on a `dynamic` Vault mount issues a
 * new secret with a lease that is held, renewed and revoked by its
 * holder (`holdLease`); the issue is not cancelled with the caller, so no
 * lease is lost, and is revoked when the caller has gone meanwhile. Every
 * other reference is resolved and its value held only by the operation
 * that asked for it. `secretResolver` resolves stored secrets only, for
 * the OAuth client of people's connections.
 *
 * @param config - The gateway's configuration: its `secrets` and the upstream timeouts that bound a lease.
 * @param logger - The logger of the leases' holders.
 * @returns The secret source, the resolver of stored secrets and the served schemes, or the resolver's error.
 */
export function createGatewaySecrets(
  config: IGatewayConfig,
  logger: Logger,
): IResult<
  {
    readonly secrets: ISecretSource;
    readonly secretResolver: SecretResolver;
    readonly secretSchemes: readonly SecretScheme[];
  },
  IError
> {
  const { vault, providers } = providersOf(config);
  const created = createSecretResolver(providers);
  if (!created.isOk) return created;
  const resolver = created.value;
  const dynamicMounts = new Set(
    Object.entries(config.secrets.vault?.mounts ?? {})
      .filter(([, mount]) => mount.kind === "dynamic")
      .map(([name]) => name),
  );
  const limitMs =
    Math.max(config.upstream.maxTimeout, config.upstream.discoveryTimeout) + LEASE_LIMIT_MARGIN_MS;
  return ok({
    secretResolver: storedOnly(resolver, dynamicMounts),
    secretSchemes: providers.map((provider) => provider.scheme),
    secrets: {
      isDynamic: (reference) => dynamicReferenceOf(reference, dynamicMounts) !== undefined,
      acquire: async (reference, context) => {
        const dynamic = dynamicReferenceOf(reference, dynamicMounts);
        if (vault === undefined || dynamic === undefined) return acquireStored(resolver, reference, context);
        return acquireDynamicSecret({ vault, reference, dynamic, context, limitMs, logger });
      },
    },
  });
}
