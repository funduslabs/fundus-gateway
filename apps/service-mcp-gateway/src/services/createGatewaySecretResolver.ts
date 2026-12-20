import { attempt, err, type IError, type IResult, isErrorCode, ok } from "@fundusstack/core";
import type { IResolvedSecret, ISecretResolveContext, ISecretResolver } from "@fundusstack/secrets";
import type { IGatewaySecretProviders } from "../interfaces/IGatewaySecretProviders.ts";
import type { IGatewaySecretReference } from "../interfaces/IGatewaySecretReference.ts";
import { formatGatewaySecretReference } from "./formatGatewaySecretReference.ts";
import { parseGatewaySecretReference } from "./parseGatewaySecretReference.ts";

/**
 * Starts the resolution of a parsed reference with the provider of its scheme.
 *
 * @param providers - The providers by scheme.
 * @param reference - The parsed reference.
 * @param context - The caller's tenant and signal.
 * @returns The provider's pending resolution, or `undefined` when no provider serves the scheme.
 */
function resolutionOf(
  providers: IGatewaySecretProviders,
  reference: IGatewaySecretReference,
  context: ISecretResolveContext,
): (() => Promise<IResolvedSecret>) | undefined {
  if (reference.scheme === "vault") {
    const { vault } = providers;
    return vault === undefined ? undefined : () => vault(reference, context);
  }
  const { azkv } = providers;
  return azkv === undefined ? undefined : () => azkv(reference, context);
}

/**
 * The result of a provider's resolution, which rejects on failure: an
 * `Error` with a code of the registry keeps its code, anything else is `internal`.
 *
 * @param resolve - Starts the resolution.
 * @returns The resolved secret, or the error.
 */
async function resolvedResultOf(
  resolve: () => Promise<IResolvedSecret>,
): Promise<IResult<IResolvedSecret, IError>> {
  const resolved = await attempt(resolve);
  if (resolved.isOk) return ok(resolved.value);
  const { error } = resolved;
  if (error instanceof Error && "code" in error && isErrorCode(error.code))
    return err({ code: error.code, detail: error.message, cause: error });
  return err({ code: "internal", detail: "The secret could not be resolved.", cause: error });
}

/**
 * Combines the gateway's providers into one resolver that picks the
 * provider by the reference's scheme, as `createSecretResolver` of
 * `@fundusstack/secrets` did before 0.11 removed it. A malformed reference
 * is `invalid_secret_reference`, a scheme without a provider
 * `secret_provider_missing`. Temporary: FUN-220 replaces it with the
 * secret provider contract (`createSecretProviderClient`).
 *
 * @param providers - The provider of each served scheme.
 * @returns The resolver.
 */
export function createGatewaySecretResolver(providers: IGatewaySecretProviders): ISecretResolver {
  return {
    resolve: async (input, context) => {
      const text = typeof input === "string" ? input : formatGatewaySecretReference(input);
      const reference = parseGatewaySecretReference(text);
      if (reference === undefined)
        return err({ code: "invalid_secret_reference", detail: "The secret reference is malformed." });
      const resolution = resolutionOf(providers, reference, context);
      if (resolution === undefined)
        return err({
          code: "secret_provider_missing",
          detail: `No secret provider for "${reference.scheme}://".`,
        });
      return resolvedResultOf(resolution);
    },
  };
}
