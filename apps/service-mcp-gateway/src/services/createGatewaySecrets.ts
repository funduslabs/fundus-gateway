import { attempt, err, type IError, type IResult, type Logger, ok } from "@fundusstack/core";
import {
  type AnySecretProvider,
  createSecretResolver,
  formatSecretReference,
  parseSecretReference,
  type SecretResolver,
  type SecretScheme,
} from "@fundusstack/secrets";
import { createAzureKeyVaultSecretProvider } from "@fundusstack/secrets-azure-key-vault";
import { createVaultSecretProvider } from "@fundusstack/secrets-vault";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { createStaticSecretProviders } from "./createStaticSecretProviders.ts";
import { holdLease } from "./holdLease.ts";
import type { ISecretSource } from "../interfaces/ISecretSource.ts";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/** Time a lease may be held past the longest upstream operation, for the steps around it. */
const LEASE_LIMIT_MARGIN_MS = 30_000;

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
  const { vault: vaultConfig, azureKeyVault } = config.secrets;
  const vault = vaultConfig === undefined ? undefined : createVaultSecretProvider(vaultConfig);
  const providers: AnySecretProvider[] = [
    ...(vault === undefined ? [] : [vault]),
    ...(azureKeyVault === undefined ? [] : [createAzureKeyVaultSecretProvider(azureKeyVault)]),
    ...createStaticSecretProviders(config),
  ];
  const created = createSecretResolver(providers);
  if (!created.isOk) return created;
  const resolver = created.value;
  const dynamicMounts = new Set(
    Object.entries(vaultConfig?.mounts ?? {})
      .filter(([, mount]) => mount.kind === "dynamic")
      .map(([name]) => name),
  );
  const limitMs =
    Math.max(config.upstream.maxTimeout, config.upstream.discoveryTimeout) + LEASE_LIMIT_MARGIN_MS;
  const dynamicPathOf = (reference: string) => {
    const parsed = parseSecretReference(reference);
    return parsed?.scheme === "vault" && dynamicMounts.has(parsed.mount) ? parsed : undefined;
  };
  return ok({
    // Stored secrets only (an OAuth client's secret, for one): resolving a dynamic mount would issue a lease nothing revokes.
    secretResolver: {
      resolve: async (reference, context) => {
        const text = typeof reference === "string" ? reference : formatSecretReference(reference);
        if (dynamicPathOf(text) !== undefined) {
          return err({
            code: "secret_kind_mismatch",
            detail: `${text} names a dynamic secret; only a stored secret can be resolved here.`,
          });
        }
        return resolver.resolve(reference, context);
      },
    },
    secretSchemes: providers.map((provider) => provider.scheme),
    secrets: {
      isDynamic: (reference) => dynamicPathOf(reference) !== undefined,
      acquire: async (reference, context) => {
        const dynamic = dynamicPathOf(reference);
        if (vault === undefined || dynamic === undefined) {
          const resolved = await resolver.resolve(reference, context);
          if (!resolved.isOk) return err(requestErrorOfStack(resolved.error));
          return ok({ value: resolved.value.value, release: async () => {} });
        }
        if (dynamic.version !== undefined) {
          return err({ code: "invalid_secret_reference", detail: "A dynamic secret has no versions." });
        }
        if (isAborted(context.signal)) return err(requestErrorOf(context.signal?.reason));
        // Issued without the caller's signal: a request cut short after Vault issued the secret would
        // never learn its lease. The provider's timeout bounds it; a caller gone meanwhile gets it revoked.
        const issued = await attempt(() =>
          vault.readDynamicSecret(
            { mount: dynamic.mount, path: dynamic.path },
            { tenantId: context.tenantId },
          ),
        );
        if (!issued.isOk) return err(requestErrorOf(issued.error));
        const { data, lease } = issued.value;
        const release = holdLease({ vault, lease, tenantId: context.tenantId, reference, limitMs, logger });
        const value = Object.hasOwn(data, dynamic.field) ? data[dynamic.field] : undefined;
        if (typeof value !== "string") {
          await release();
          return err({
            code: "secret_field_missing",
            detail: `The dynamic secret ${reference} has no such field.`,
          });
        }
        if (isAborted(context.signal)) {
          await release();
          return err(requestErrorOf(context.signal?.reason));
        }
        return ok({ value, release });
      },
    },
  });
}

/** Whether the caller gave up; read each time, as it changes while the secret is issued. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}
