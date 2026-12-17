import { type IError, type IResult, ok } from "@fundusstack/core";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import {
  createDataKeys,
  createKeyManagement,
  decryptSecret,
  encryptSecret,
  type DataKeys,
} from "@fundusstack/secrets";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import type { DatabaseContext } from "../database/interfaces/DatabaseContext.ts";
import { valueOf } from "../results/valueOf.ts";
import { withDataKeyRewrapTransaction } from "../database/withDataKeyRewrapTransaction.ts";
import { createDataKeyStore } from "./createDataKeyStore.ts";
import type { StoredSecretInput } from "./interfaces/StoredSecretInput.ts";
import type { StoredSecrets } from "./interfaces/StoredSecrets.ts";
import { secretsDataKey } from "./tables/secretsDataKey.ts";

/**
 * The stored secrets of the gateway with the key management of
 * `keyManagement` (a key file, also a mounted Kubernetes secret, or the
 * transit engine of OpenBao or HashiCorp Vault) and the data keys of
 * `secrets_data_key`, kept unwrapped in memory for `durations.dataKeyCache`. A key
 * file is read now: a missing or bad one fails the start. Failures of
 * `@fundusstack/secrets` come back as `FundusError`s of `@fundusstack/core`
 * with the same code and the status of the error code registry.
 */
export function createStoredSecrets(
  config: GatewayConfig,
  context: DatabaseContext,
): IResult<StoredSecrets, IError> {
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
    keyRingOf: async (tenantId) => valueOf(await dataKeys.keyRingOf(tenantId)),
    rewrap: async () => {
      const owners = rethrownValueOf(
        await withDataKeyRewrapTransaction(context, async (database) => {
          const rows = await database
            .selectDistinct({ tenantId: secretsDataKey.tenantId })
            .from(secretsDataKey);
          return ok(rows.map((row) => row.tenantId));
        }),
      );
      return valueOf(await dataKeys.rewrap(owners));
    },
  });
}

/** What a stored secret is bound to: the row's entries and its tenant, which a row cannot override. */
function associatedDataOf(input: StoredSecretInput): Readonly<Record<string, string>> {
  return { ...input.associatedData, tenantId: input.tenantId };
}
