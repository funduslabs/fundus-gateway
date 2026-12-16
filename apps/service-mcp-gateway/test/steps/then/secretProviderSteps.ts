import { ok } from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";
import { postgresUrl, useDatabase, waitUntil } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { callVaultAsRoot } from "../../support/vault/callVaultAsRoot.ts";

/** The bearer token of the last `tools/call` a stub MCP server received. */
async function lastBearerOf(world: GatewayWorld, name: string): Promise<string> {
  const call = (await requireMcpServer(world, name).requests())
    .filter((request) => request.body["method"] === "tools/call")
    .at(-1);
  const authorization = call?.headers["authorization"];
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer "))
    throw new Error(`The last call to ${name} carried no bearer token.`);
  return authorization.slice("Bearer ".length);
}

/** The logins Vault's database engine created (`v-<role>-…`), now. */
async function vaultLoginsOf(world: GatewayWorld): Promise<string[]> {
  const rows = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<{ rolname: string }[]>`select rolname from pg_roles where rolname like 'v-%'`,
  );
  return rows.map((row) => row.rolname);
}

/** Whether PostgreSQL accepts the login with the password. */
async function logsIn(world: GatewayWorld, user: string, password: string): Promise<boolean> {
  const { host, port } = world.environment.postgres;
  const url = postgresUrl({ endpoint: { host, port, database: "postgres" }, role: { user, password } });
  return useDatabase(url, (sql) => sql`select 1`).then(
    () => true,
    () => false,
  );
}

Then(
  "the credential of the last call to the MCP server {string} logs in to PostgreSQL",
  async function (this: GatewayWorld, name: string) {
    const password = await lastBearerOf(this, name);
    for (const login of await vaultLoginsOf(this)) {
      if (await logsIn(this, login, password)) {
        this.values.set("dynamicLogin", login);
        return;
      }
    }
    throw new Error(`No login Vault created accepts the credential the MCP server ${name} received.`);
  },
);

Then(
  "the credential of the last call to the MCP server {string} still logs in to PostgreSQL",
  async function (this: GatewayWorld, name: string) {
    const login = this.values.get("dynamicLogin");
    ok(login !== undefined, "No login was found for the credential before.");
    ok(await logsIn(this, login, await lastBearerOf(this, name)), `The login ${login} no longer works.`);
  },
);

/**
 * How long a revoked login may take to disappear: well below the 2 s a
 * lease of the test role lives after its last renewal, so a lease that
 * only expired does not pass for a revoked one.
 */
const REVOCATION_MS = 1_000;

Then("the PostgreSQL login of that credential is dropped", async function (this: GatewayWorld) {
  const login = this.values.get("dynamicLogin");
  ok(login !== undefined, "No login was found for the credential before.");
  await waitUntil(async () => ((await vaultLoginsOf(this)).includes(login) ? undefined : true), {
    timeoutMs: REVOCATION_MS,
    intervalMs: 50,
    description: `the login ${login} to be dropped`,
  });
});

Then(
  "no PostgreSQL login accepts the credential of the last call to the MCP server {string}",
  async function (this: GatewayWorld, name: string) {
    const password = await lastBearerOf(this, name);
    await waitUntil(
      async () => {
        for (const login of await vaultLoginsOf(this)) {
          if (await logsIn(this, login, password)) return undefined;
        }
        return true;
      },
      { timeoutMs: REVOCATION_MS, intervalMs: 50, description: "the credential's login to be dropped" },
    );
  },
);

Then("Vault holds no lease of {string}", async function (this: GatewayWorld, prefix: string) {
  // Definition checks issue and revoke leases of their own every second; there is a moment without any.
  // Within REVOCATION_MS, so a lease that only expired does not pass for a revoked one.
  await waitUntil(
    async () => {
      const leases = await callVaultAsRoot(this.environment.vault, "LIST", `sys/leases/lookup/${prefix}/`);
      const keys = (leases?.["data"]?.keys as unknown[] | undefined) ?? [];
      return keys.length === 0 ? true : undefined;
    },
    { timeoutMs: REVOCATION_MS, intervalMs: 50, description: `Vault to hold no lease of ${prefix}` },
  );
});

When("{int} ms have passed", { timeout: 30_000 }, async function (this: GatewayWorld, ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
});
