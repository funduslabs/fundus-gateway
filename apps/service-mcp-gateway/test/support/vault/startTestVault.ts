import type { IStartedContainer } from "@fundusstack/testing";
import { startVault } from "@fundusstack/testing";
import { callVaultAsRoot } from "./callVaultAsRoot.ts";
import type { TestVault } from "./TestVault.ts";
import { testVaultSecrets } from "./testVaultSecrets.ts";

/** The gateway's policy: read its KV paths. */
const POLICY = `
path "secret/data/mcp/*" { capabilities = ["read"] }
`;

/**
 * Starts Vault in dev mode and sets it up for the gateway: the KV secrets
 * of `testVaultSecrets` (one outside the gateway's policy) and an AppRole
 * with that policy.
 */
export async function startTestVault(): Promise<{
  readonly vault: TestVault;
  readonly container: IStartedContainer<unknown>["container"];
}> {
  const started = await startVault();
  const { endpoint } = started;
  const root = (method: string, path: string, body?: unknown) =>
    callVaultAsRoot(endpoint, method, path, body);
  await root("POST", `secret/data/${testVaultSecrets.kvPath}`, { data: { token: testVaultSecrets.kvToken } });
  await root("POST", `secret/data/${testVaultSecrets.restrictedPath}`, { data: { token: "restricted" } });
  await root("PUT", "sys/policies/acl/gateway", { policy: POLICY });
  await root("POST", "sys/auth/approle", { type: "approle" });
  await root("POST", "auth/approle/role/gateway", { token_policies: ["gateway"], token_ttl: "1h" });
  const roleId = (await root("GET", "auth/approle/role/gateway/role-id"))?.["data"].role_id as string;
  const secretId = (await root("POST", "auth/approle/role/gateway/secret-id"))?.["data"].secret_id as string;
  return { vault: { ...endpoint, roleId, secretId }, container: started.container };
}
