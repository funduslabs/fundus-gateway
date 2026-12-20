import { err, type IError, type IResult, ok } from "@fundusstack/core";
import {
  createDataKeys,
  createKeyManagement,
  decryptSecret,
  encryptSecret,
  type IDataKeys,
} from "@fundusstack/secrets";
import type { IRequestError } from "@fundusstack/server";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { withDataKeyRewrapTransaction } from "../repositories/withDataKeyRewrapTransaction.ts";
import { createDataKeyStore } from "../repositories/createDataKeyStore.ts";
import type { IStoredSecretArgs } from "../interfaces/IStoredSecretArgs.ts";
import type { IStoredSecrets } from "../interfaces/IStoredSecrets.ts";
import { secretsDataKey } from "../tables/secretsDataKey.ts";

/**
 * Encrypts a secret with the data key of its tenant.
 *
 * @param dataKeys - The data keys.
 * @param input - The tenant, the row's entries and the plaintext.
 * @returns The ciphertext, or the error with the code `@fundusstack/secrets` gave it.
 */
async function encryptWith(
  dataKeys: IDataKeys,
  input: IStoredSecretArgs & { readonly plaintext: string },
): Promise<IResult<string, IRequestError>> {
  const keyRing = await dataKeys.keyRingOf(input.tenantId);
  if (!keyRing.isOk) return err(requestErrorOfStack(keyRing.error));
  const encrypted = encryptSecret({
    keyRing: keyRing.value,
    plaintext: input.plaintext,
    associatedData: associatedDataOf(input),
  });
  return encrypted.isOk ? encrypted : err(requestErrorOfStack(encrypted.error));
}

/**
 * Decrypts a secret with the data key of its tenant.
 *
 * @param dataKeys - The data keys.
 * @param input - The tenant, the row's entries and the ciphertext.
 * @returns The plaintext, or the error with the code `@fundusstack/secrets` gave it.
 */
async function decryptWith(
  dataKeys: IDataKeys,
  input: IStoredSecretArgs & { readonly ciphertext: string },
): Promise<IResult<string, IRequestError>> {
  const keyRing = await dataKeys.keyRingOf(input.tenantId);
  if (!keyRing.isOk) return err(requestErrorOfStack(keyRing.error));
  const decrypted = decryptSecret({
    keyRing: keyRing.value,
    ciphertext: input.ciphertext,
    associatedData: associatedDataOf(input),
  });
  return decrypted.isOk ? decrypted : err(requestErrorOfStack(decrypted.error));
}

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
  const dataKeys: IDataKeys = createDataKeys({
    keyManagement: keyManagement.value,
    store: createDataKeyStore(context),
    cacheTtlMs: config.durations.dataKeyCache,
  });
  return ok({
    dataKeys,
    encrypt: (input) => encryptWith(dataKeys, input),
    decrypt: (input) => decryptWith(dataKeys, input),
    keyRingOf: async (tenantId) => {
      const keyRing = await dataKeys.keyRingOf(tenantId);
      return keyRing.isOk ? keyRing : err(requestErrorOfStack(keyRing.error));
    },
    rewrap: () => rewrapAll(context, dataKeys),
  });
}

/** What a stored secret is bound to: the row's entries and its tenant, which a row cannot override. */
function associatedDataOf(input: IStoredSecretArgs): Readonly<Record<string, string>> {
  return { ...input.associatedData, tenantId: input.tenantId };
}
