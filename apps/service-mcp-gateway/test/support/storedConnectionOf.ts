import {
  createFileKeyManagement,
  createKeyRing,
  createOAuthConnectionClient,
  type IOAuthClientCredentials,
  type IOAuthConnectionClient,
  type IOAuthGrant,
} from "@fundusstack/server-sdk/secrets";
import { err, type IError, type IResult } from "@fundusstack/platform-sdk/core";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "./GatewayWorld.ts";
import { writeMasterKeyFiles } from "./service/writeMasterKeyFiles.ts";
import { testConnectionKeys } from "./testConnectionKeys.ts";
import { testMasterKeys } from "./testMasterKeys.ts";

/** A person's stored connection to a server and the gateway's client there, as the database holds them. */
export interface StoredConnection {
  readonly tenantId: string;
  readonly id: string;
  readonly principalId: string;
  readonly serverId: string;
  readonly grant: IOAuthGrant;
  readonly client: IOAuthClientCredentials;
}

/** The connection of a person to a server and the target's client, read past row-level security. */
export async function storedConnectionOf(
  world: GatewayWorld,
  input: { readonly principal: string; readonly server: string },
): Promise<StoredConnection> {
  const serverId = world.values.get(input.server) ?? "";
  const principalId = world.values.get(input.principal) ?? "";
  const [row] = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<
      {
        tenantId: string;
        id: string;
        issuer: string;
        clientId: string;
        accessToken: string;
        refreshToken: string | null;
        client: IOAuthClientCredentials;
      }[]
    >`
      select c.tenant_id as "tenantId", c.id, c.issuer, c.client_id as "clientId",
        c.access_token as "accessToken", c.refresh_token as "refreshToken", t.client
      from mcp_gateway.connections_connection c
      join mcp_gateway.connections_target t on t.tenant_id = c.tenant_id and t.server_id = c.server_id
      where c.server_id = ${serverId} and c.principal_id = ${principalId}`,
  );
  if (row === undefined) throw new Error(`${input.principal} has no connection to ${input.server}.`);
  const { refreshToken, ...rest } = row;
  return {
    tenantId: rest.tenantId,
    id: rest.id,
    principalId,
    serverId,
    client: rest.client,
    grant: {
      issuer: rest.issuer,
      clientId: rest.clientId,
      accessToken: rest.accessToken,
      ...(refreshToken === null ? {} : { refreshToken }),
    },
  };
}

/**
 * An OAuth client with the tenant's data keys, unwrapped with the test
 * master key as only the gateway's key management can, or, with
 * `installation`, one that encrypts with `connections.encryptionKeys` and
 * also decrypts with the data keys.
 */
export async function testOAuthClientOf(
  world: GatewayWorld,
  input: { readonly tenantId: string; readonly installation?: boolean },
): Promise<IOAuthConnectionClient> {
  const keyManagement = valueOf(
    createFileKeyManagement({
      active: "k1",
      keys: writeMasterKeyFiles(world.environment.runDirectory, Object.keys(testMasterKeys)),
    }),
  );
  const rows = await useDatabase(
    world.environment.postgres.url,
    (sql) => sql<{ version: number; wrappedKey: string }[]>`
      select version, wrapped_key as "wrappedKey" from mcp_gateway.secrets_data_key
      where tenant_id = ${input.tenantId} order by version`,
  );
  const keys = await Promise.all(
    rows.map(async ({ version, wrappedKey }) => {
      const key = valueOf(await keyManagement.unwrapDataKey({ wrappedKey, owner: input.tenantId }));
      return [String(version), key.toString("base64")] as const;
    }),
  );
  const active = String(rows.at(-1)?.version ?? "");
  const dataKeys = valueOf(createKeyRing({ active, keys: Object.fromEntries(keys) }));
  const installationKeys = valueOf(createKeyRing(testConnectionKeys));
  return valueOf(
    createOAuthConnectionClient({
      keyRing: input.installation === true ? installationKeys : dataKeys,
      ...(input.installation === true ? { previousKeyRings: [dataKeys] } : {}),
      // The client only decrypts here; it calls no target.
      wayOut: async () => err({ code: "internal", detail: "The test client calls no target." }),
      isAllowedUrl: () => true,
    }),
  );
}

/** The associated data of a connection's tokens, as the gateway binds them. */
export function connectionRowOf(connection: StoredConnection): {
  readonly record: string;
  readonly id: string;
} {
  return { record: "connections_connection", id: connection.id };
}

/** The value of a result of `@fundusstack/server-sdk/secrets`; its error fails the step. */
export function valueOf<TValue>(result: IResult<TValue, IError>): TValue {
  if (!result.isOk) throw new Error(result.error.detail);
  return result.value;
}
