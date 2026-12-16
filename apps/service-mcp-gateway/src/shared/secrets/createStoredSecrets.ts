import { FundusError } from "@funduslabs/core";
import { isFundusError as isStackError } from "@fundusstack/core";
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
 * file is read now: a missing or bad one fails the start. Errors of
 * `@fundusstack/secrets` come back as `FundusError`s of `@funduslabs/core`
 * with the same code, status and message, which name no secret.
 */
export function createStoredSecrets(
  config: GatewayConfig,
  context: DatabaseContext,
): StoredSecrets | undefined {
  const keyManagement = config.keyManagement;
  if (keyManagement === undefined) return undefined;
  const dataKeys: DataKeys = asGatewayErrors(() =>
    createDataKeys({
      keyManagement: createKeyManagement(keyManagement),
      store: createDataKeyStore(context),
      cacheTtlMs: config.durations.dataKeyCache,
    }),
  );
  return {
    encrypt: async (input) => {
      const keyRing = await asGatewayErrorsAsync(() => dataKeys.keyRingOf(input.tenantId));
      return asGatewayErrors(() =>
        encryptSecret({ keyRing, plaintext: input.plaintext, associatedData: associatedDataOf(input) }),
      );
    },
    decrypt: async (input) => {
      const keyRing = await asGatewayErrorsAsync(() => dataKeys.keyRingOf(input.tenantId));
      return asGatewayErrors(() =>
        decryptSecret({ keyRing, ciphertext: input.ciphertext, associatedData: associatedDataOf(input) }),
      );
    },
    rewrap: async () => {
      const owners = await withDataKeyRewrapTransaction(context, async (database) => {
        const rows = await database
          .selectDistinct({ tenantId: secretsDataKey.tenantId })
          .from(secretsDataKey);
        return rows.map((row) => row.tenantId);
      });
      return asGatewayErrorsAsync(() => dataKeys.rewrap(owners));
    },
  };
}

/** What a stored secret is bound to: the row's entries and its tenant, which a row cannot override. */
function associatedDataOf(input: StoredSecretInput): Readonly<Record<string, string>> {
  return { ...input.associatedData, tenantId: input.tenantId };
}

/** An error of `@fundusstack/secrets` as the gateway's `FundusError`, which its error handling knows. */
function gatewayErrorOf(error: unknown): unknown {
  if (!isStackError(error)) return error;
  return new FundusError(error.code, error.message, {
    status: error.status,
    ...(error.details === undefined ? {} : { details: error.details }),
  });
}

/** Runs `work`, turning errors of `@fundusstack/secrets` into the gateway's. */
function asGatewayErrors<TResult>(work: () => TResult): TResult {
  try {
    return work();
  } catch (error) {
    throw gatewayErrorOf(error);
  }
}

/** `asGatewayErrors` for asynchronous work. */
async function asGatewayErrorsAsync<TResult>(work: () => Promise<TResult>): Promise<TResult> {
  try {
    return await work();
  } catch (error) {
    throw gatewayErrorOf(error);
  }
}
