import type { IPostgresEndpoint, IStartedContainer } from "@fundusstack/testing";
import { startVault } from "@fundusstack/testing";
import { callVaultAsRoot } from "./callVaultAsRoot.ts";
import type { TestVault } from "./TestVault.ts";
import { testVaultSecrets } from "./testVaultSecrets.ts";

/** The gateway's policy: read its KV paths and the database role, manage leases. */
const POLICY = `
path "secret/data/mcp/*" { capabilities = ["read"] }
path "database/creds/${testVaultSecrets.databaseRole}" { capabilities = ["read"] }
path "sys/leases/renew" { capabilities = ["update"] }
path "sys/leases/revoke" { capabilities = ["update"] }
`;

/**
 * Starts Vault in dev mode and sets it up for the gateway: the KV secrets
 * of `testVaultSecrets` (one outside the gateway's policy), an AppRole
 * with that policy, and the database engine on the run's PostgreSQL with
 * a role that creates a login per lease, valid for 2 s unless renewed,
 * and drops it when the lease is revoked.
 */
export async function startTestVault(
  postgres: IStartedContainer<IPostgresEndpoint>,
): Promise<{ readonly vault: TestVault; readonly container: IStartedContainer<unknown>["container"] }> {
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
  // Vault reaches PostgreSQL inside Docker, at the container's address.
  const network = postgres.container.getNetworkNames()[0] ?? "bridge";
  const host = postgres.container.getIpAddress(network);
  const { superuser } = postgres.endpoint;
  await root("POST", "sys/mounts/database", { type: "database" });
  await root("POST", "database/config/postgres", {
    plugin_name: "postgresql-database-plugin",
    connection_url: `postgresql://{{username}}:{{password}}@${host}:5432/postgres?sslmode=disable`,
    username: superuser.user,
    password: superuser.password,
    allowed_roles: [testVaultSecrets.databaseRole],
  });
  await root("POST", `database/roles/${testVaultSecrets.databaseRole}`, {
    db_name: "postgres",
    creation_statements: [
      `CREATE ROLE "{{name}}" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}';`,
    ],
    default_ttl: "2s",
    max_ttl: "10m",
  });
  return { vault: { ...endpoint, roleId, secretId }, container: started.container };
}
