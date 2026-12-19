import { err, type IError, type IResult, ok } from "@fundusstack/core";
import {
  createDataKeys,
  createKeyManagement,
  decryptSecret,
  encryptSecret,
  type DataKeys,
} from "@fundusstack/secrets";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { withDataKeyRewrapTransaction } from "../repositories/withDataKeyRewrapTransaction.ts";
import { createDataKeyStore } from "../repositories/createDataKeyStore.ts";
import type { IStoredSecretArgs } from "../interfaces/IStoredSecretArgs.ts";
import type { IStoredSecrets } from "../interfaces/IStoredSecrets.ts";
import { secretsDataKey } from "../tables/secretsDataKey.ts";

/**
 * The stored secrets of the gateway with the key management of
 * `keyManagement` (a key file, also a mounted Kubernetes secret, or the
 * transit engine of OpenBao or HashiCorp Vault) and the data keys of
 * `secrets_data_key`, kept unwrapped in memory for `durations.dataKeyCache`. A key
 * file is read now: a missing or bad one fails the start. Every method
 * returns its failure with the code `@fundusstack/secrets` gave it.
 *
 * @param config - The gateway's configuration with `keyManagement` and the data key cache's duration.
 * @param context - The database that stores the data keys and the start state.
 * @returns The stored secrets, or the error of a key management that cannot be created.
 */
export function createStoredSecrets(
  config: IGatewayConfig,
  context: IDatabaseContext,
): IResult<IStoredSecrets, IError> {
  const keyManagement = createKeyManagement(config.keyManagement);
  if (!keyManagement.isOk) return keyManagement;
  const dataKeys: DataKeys = createDataKeys({
    keyManagement: keyManagement.value,
    store: createDataKeyStore(context),
    cacheTtlMs: config.durations.dataKeyCache,
  });
  return ok({
    dataKeys,
    encrypt: async (input) => {
      const keyRing = await dataKeys.keyRingOf(input.tenantId);
      if (!keyRing.isOk) return err(requestErrorOfStack(keyRing.error));
      const encrypted = await encryptSecret({
        keyRing: keyRing.value,
        plaintext: input.plaintext,
        associatedData: associatedDataOf(input),
      });
      return encrypted.isOk ? encrypted : err(requestErrorOfStack(encrypted.error));
    },
    decrypt: async (input) => {
      const keyRing = await dataKeys.keyRingOf(input.tenantId);
      if (!keyRing.isOk) return err(requestErrorOfStack(keyRing.error));
      const decrypted = await decryptSecret({
        keyRing: keyRing.value,
        ciphertext: input.ciphertext,
        associatedData: associatedDataOf(input),
      });
      return decrypted.isOk ? decrypted : err(requestErrorOfStack(decrypted.error));
    },
    keyRingOf: async (tenantId) => {
      const keyRing = await dataKeys.keyRingOf(tenantId);
      return keyRing.isOk ? keyRing : err(requestErrorOfStack(keyRing.error));
    },
    rewrap: async () => {
      const owners = await withDataKeyRewrapTransaction(context, async (database) => {
        const rows = await database
          .selectDistinct({ tenantId: secretsDataKey.tenantId })
          .from(secretsDataKey);
        return ok(rows.map((row) => row.tenantId));
      });
      if (!owners.isOk) return owners;
      const rewrapped = await dataKeys.rewrap(owners.value);
      return rewrapped.isOk ? rewrapped : err(requestErrorOfStack(rewrapped.error));
    },
  });
}

/** What a stored secret is bound to: the row's entries and its tenant, which a row cannot override. */
function associatedDataOf(input: IStoredSecretArgs): Readonly<Record<string, string>> {
  return { ...input.associatedData, tenantId: input.tenantId };
}
