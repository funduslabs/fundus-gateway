import { setTimeout as delay } from "node:timers/promises";
import { Then } from "@cucumber/cucumber";
import { createFileKeyManagement } from "@fundusstack/server-sdk/secrets";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { writeMasterKeyFiles } from "../../support/service/writeMasterKeyFiles.ts";
import { testMasterKeys } from "../../support/testMasterKeys.ts";

/** How long the rewrap of a gateway that just started may take. */
const REWRAP_TIMEOUT_MS = 10_000;

/** The wrapped data keys of a tenant in `secrets_data_key`, read past row-level security. */
function dataKeysOf(world: GatewayWorld, tenantId: string) {
  return useDatabase(
    world.databaseUrl,
    (sql) => sql<{ version: number; wrappedKey: string }[]>`
      select version, wrapped_key as "wrappedKey" from mcp_gateway.secrets_data_key
      where tenant_id = ${tenantId} order by version`,
  );
}

/** The id of the master key a wrapped data key names: `v1.<keyId>.<iv>.<tag>.<ciphertext>`. */
function masterKeyIdOf(wrappedKey: string): string | undefined {
  return wrappedKey.split(".")[1];
}

Then(
  "{string} and {string} have data keys of their own",
  async function (this: GatewayWorld, first: string, second: string) {
    // Unwrapped with the test master key, as only the gateway's key management can: the keys themselves differ.
    const keyManagement = createFileKeyManagement({
      active: "k1",
      keys: writeMasterKeyFiles(this.environment.runDirectory, Object.keys(testMasterKeys)),
    });
    if (!keyManagement.isOk) throw new Error(keyManagement.error.detail);
    const keys = await Promise.all(
      [first, second].map(async (name) => {
        const owner = requireOrganization(this, name).tenantId;
        const rows = await dataKeysOf(this, owner);
        if (rows.length !== 1) throw new Error(`${name} has ${rows.length} data keys, not 1.`);
        const [row] = rows;
        const key = await keyManagement.value.unwrapDataKey({ wrappedKey: row?.wrappedKey ?? "", owner });
        if (!key.isOk) throw new Error(key.error.detail);
        return key.value.toString("base64");
      }),
    );
    if (keys[0] === keys[1]) throw new Error(`${first} and ${second} share their data key.`);
  },
);

Then(
  "every data key of {string} is wrapped with the master key {string}",
  { timeout: REWRAP_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, name: string, keyId: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const deadline = Date.now() + REWRAP_TIMEOUT_MS;
    for (;;) {
      const rows = await dataKeysOf(this, tenantId);
      const ids = rows.map((row) => masterKeyIdOf(row.wrappedKey));
      if (rows.length > 0 && ids.every((id) => id === keyId)) return;
      if (Date.now() > deadline)
        throw new Error(`The data keys of ${name} are wrapped with ${ids.join(", ") || "nothing"}.`);
      await delay(200);
    }
  },
);

Then(
  "every data key of {string} is wrapped by the transit engine",
  async function (this: GatewayWorld, name: string) {
    const rows = await dataKeysOf(this, requireOrganization(this, name).tenantId);
    // Transit ciphertexts name the version of the transit key: `vault:v<n>:…`.
    if (rows.length === 0 || !rows.every((row) => row.wrappedKey.startsWith("vault:v"))) {
      throw new Error(`The data keys of ${name} are not wrapped by the transit engine.`);
    }
  },
);

Then("{string} has {int} data key(s)", async function (this: GatewayWorld, name: string, count: number) {
  const rows = await dataKeysOf(this, requireOrganization(this, name).tenantId);
  if (rows.length !== count) throw new Error(`${name} has ${rows.length} data keys, not ${count}.`);
});
