import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IAcquireDynamicSecretArgs } from "../interfaces/IAcquireDynamicSecretArgs.ts";
import type { IAcquiredSecret } from "../interfaces/IAcquiredSecret.ts";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import { holdLease } from "./holdLease.ts";

/**
 * Whether the caller gave up; read each time, as it changes while the secret is issued.
 *
 * @param signal - The caller's signal, if any.
 * @returns Whether it is aborted.
 */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/**
 * Issues a new secret of a `dynamic` Vault mount with a lease that its
 * holder holds, renews and revokes (`holdLease`). The issue is not
 * cancelled with the caller, so no lease is lost: a request cut short after
 * Vault issued the secret would never learn its lease. The provider's
 * timeout bounds it; a caller gone meanwhile gets it revoked, and so does a
 * secret without the referenced field.
 *
 * @param input - The Vault provider, the reference, the caller's context, the longest hold and the logger.
 * @returns The value with its release, or the error of the reference, the issue or a caller that went away.
 */
export async function acquireDynamicSecret(
  input: IAcquireDynamicSecretArgs,
): Promise<IResult<IAcquiredSecret, IRequestError>> {
  const { vault, dynamic, context, reference } = input;
  if (dynamic.version !== undefined) {
    return err({ code: "invalid_secret_reference", detail: "A dynamic secret has no versions." });
  }
  if (isAborted(context.signal)) return err(requestErrorOf(context.signal?.reason));
  const issued = await attempt(() =>
    vault.readDynamicSecret({ mount: dynamic.mount, path: dynamic.path }, { tenantId: context.tenantId }),
  );
  if (!issued.isOk) return err(requestErrorOf(issued.error));
  const { data, lease } = issued.value;
  const release = holdLease({
    vault,
    lease,
    tenantId: context.tenantId,
    reference,
    limitMs: input.limitMs,
    logger: input.logger,
  });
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
}
