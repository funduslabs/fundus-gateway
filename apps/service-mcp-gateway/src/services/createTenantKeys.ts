import { err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { createDataKeys, createKeyManagement, type IDataKeys } from "@fundusstack/server-sdk/secrets";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { withDataKeyRewrapTransaction } from "../repositories/withDataKeyRewrapTransaction.ts";
import { createDataKeyStore } from "../repositories/createDataKeyStore.ts";
import type { ITenantKeys } from "../interfaces/ITenantKeys.ts";
import { secretsDataKey } from "../tables/secretsDataKey.ts";

/**
 * Wraps the data key of every tenant that has one with the active master key.
 *
 * @param context - The database that stores the data keys.
 * @param dataKeys - The data keys.
 * @returns How many were wrapped again, or the error of the read or the rewrap.
 */
async function rewrapAll(
  context: IDatabaseContext,
  dataKeys: IDataKeys,
): Promise<IResult<number, IRequestError>> {
  const owners = await withDataKeyRewrapTransaction(context, async (database) => {
    const rows = await database.selectDistinct({ tenantId: secretsDataKey.tenantId }).from(secretsDataKey);
    return ok(rows.map((row) => row.tenantId));
  });
  if (!owners.isOk) return owners;
  const rewrapped = await dataKeys.rewrap(owners.value);
  return rewrapped.isOk ? rewrapped : err(requestErrorOfStack(rewrapped.error));
}

/**
 * The data keys of the tenants with the key management of
 * `keyManagement` (a key file, also a mounted Kubernetes secret, or the
 * transit engine of OpenBao or HashiCorp Vault), stored wrapped in
 * `secrets_data_key` and kept unwrapped in memory for `durations.dataKeyCache`. A key
 * file is read now: a missing or bad one fails the start. Every method
 * returns its failure with the code `@fundusstack/server-sdk/secrets` gave it.
 *
 * @param config - The gateway's configuration with `keyManagement` and the data key cache's duration.
 * @param context - The pool of the data keys, never the one of the transactions that need a key, and the start state.
 * @returns The keys, or the error of a key management that cannot be created.
 */
export function createTenantKeys(
  config: IGatewayConfig,
  context: IDatabaseContext,
): IResult<ITenantKeys, IError> {
  const keyManagement = createKeyManagement(config.keyManagement);
  if (!keyManagement.isOk) return keyManagement;
  const dataKeys: IDataKeys = createDataKeys({
    keyManagement: keyManagement.value,
    store: createDataKeyStore(context),
    cacheTtlMs: config.durations.dataKeyCache,
  });
  return ok({
    dataKeys,
    keyRingOf: async (tenantId) => {
      const keyRing = await dataKeys.keyRingOf(tenantId);
      return keyRing.isOk ? keyRing : err(requestErrorOfStack(keyRing.error));
    },
    rewrap: () => rewrapAll(context, dataKeys),
  });
}
