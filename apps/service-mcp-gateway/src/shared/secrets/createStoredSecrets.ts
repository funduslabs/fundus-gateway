import { FundusError } from "@funduslabs/core";
import { ERROR_CODES, type IError, type IResult } from "@fundusstack/core";
import {
  createDataKeys,
  createKeyManagement,
  decryptSecret,
  encryptSecret,
  type DataKeys,
} from "@fundusstack/secrets";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import type { DatabaseContext } from "../database/interfaces/DatabaseContext.ts";
import { withDataKeyRewrapTransaction } from "../database/withDataKeyRewrapTransaction.ts";
import { createDataKeyStore } from "./createDataKeyStore.ts";
import type { StoredSecretInput } from "./interfaces/StoredSecretInput.ts";
import type { StoredSecrets } from "./interfaces/StoredSecrets.ts";
import { secretsDataKey } from "./tables/secretsDataKey.ts";

/**
 * The stored secrets of the gateway with the key management of
 * `keyManagement` (a key file, also a mounted Kubernetes secret, or the
 * transit engine of OpenBao or HashiCorp Vault) and the data keys of
 * `secrets_data_key`, kept unwrapped in memory for `durations.dataKeyCache`;
 * `undefined` without `keyManagement`, so no secret can be stored. A key
 * file is read now: a missing or bad one fails the start. Failures of
 * `@fundusstack/secrets` come back as `FundusError`s of `@funduslabs/core`
 * with the same code and the status of the error code registry.
 */
export function createStoredSecrets(
  config: GatewayConfig,
  context: DatabaseContext,
): StoredSecrets | undefined {
  const keyManagement = config.keyManagement;
  if (keyManagement === undefined) return undefined;
  const dataKeys: DataKeys = createDataKeys({
    keyManagement: valueOf(createKeyManagement(keyManagement)),
    store: createDataKeyStore(context),
    cacheTtlMs: config.durations.dataKeyCache,
  });
  return {
    encrypt: async (input) => {
      const keyRing = valueOf(await dataKeys.keyRingOf(input.tenantId));
      return valueOf(
        await encryptSecret({ keyRing, plaintext: input.plaintext, associatedData: associatedDataOf(input) }),
      );
    },
    decrypt: async (input) => {
      const keyRing = valueOf(await dataKeys.keyRingOf(input.tenantId));
      return valueOf(
        await decryptSecret({
          keyRing,
          ciphertext: input.ciphertext,
          associatedData: associatedDataOf(input),
        }),
      );
    },
    rewrap: async () => {
      const owners = await withDataKeyRewrapTransaction(context, async (database) => {
        const rows = await database
          .selectDistinct({ tenantId: secretsDataKey.tenantId })
          .from(secretsDataKey);
        return rows.map((row) => row.tenantId);
      });
      return valueOf(await dataKeys.rewrap(owners));
    },
  };
}

/** What a stored secret is bound to: the row's entries and its tenant, which a row cannot override. */
function associatedDataOf(input: StoredSecretInput): Readonly<Record<string, string>> {
  return { ...input.associatedData, tenantId: input.tenantId };
}

/**
 * The value of a result of `@fundusstack/secrets`, or its error as the
 * gateway's `FundusError` with the same code, the status of the error code
 * registry and the detail as message, which names no secret.
 */
function valueOf<TValue>(result: IResult<TValue, IError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, cause } = result.error;
  throw new FundusError(code, detail, {
    status: ERROR_CODES[code as keyof typeof ERROR_CODES].status,
    ...(cause === undefined ? {} : { cause }),
  });
}
