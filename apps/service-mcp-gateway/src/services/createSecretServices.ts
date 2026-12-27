import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { createSecretBinder, createSecretClient } from "@fundusstack/platform-sdk";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { findServer } from "../repositories/findServer.ts";
import { withBackgroundTenantTransaction } from "../repositories/withBackgroundTenantTransaction.ts";
import { createSecretEventRelay } from "./createSecretEventRelay.ts";
import { platformAccessOf } from "./platformAccessOf.ts";
import { secretReferencesOf } from "./secretReferencesOf.ts";

/**
 * What the gateway needs for the credentials of servers, which are secrets
 * of the platform: the client that resolves the secrets bound to the
 * gateway and keeps them in the memory of this process only, the helper
 * that binds them to the server that references them, and the relay that
 * passes the events about secrets to every replica.
 *
 * @param foundation - The platform, the gateway's credentials, the logger and the Valkey connection.
 * @param database - The database the references of the servers are read from.
 * @returns The secret client, the binder and the relay.
 */
export function createSecretServices(
  foundation: Pick<IApplicationContext, "platform" | "serviceCredentials" | "logger" | "valkey">,
  database: IDatabaseContext,
): Pick<IApplicationContext, "secretResolver" | "secretBinder" | "secretEvents"> {
  const connection = {
    ...platformAccessOf(foundation.platform),
    credentials: foundation.serviceCredentials,
  };
  const secretResolver = createSecretClient(connection);
  return {
    secretResolver,
    secretBinder: createSecretBinder({
      ...connection,
      serviceAccountId: SLUG,
      readReferences: ({ tenantId, object }) => storedReferencesOf(database, { tenantId, object }),
    }),
    secretEvents: createSecretEventRelay({ ...foundation, secretResolver }),
  };
}

/** The secrets a stored server references now; none for a server that does not exist or for another object. */
async function storedReferencesOf(
  database: IDatabaseContext,
  input: { readonly tenantId: string; readonly object: string },
): Promise<IResult<readonly string[], IRequestError>> {
  const prefix = `${SCHEMA_TYPES.server}:`;
  if (!input.object.startsWith(prefix)) return ok([]);
  return withBackgroundTenantTransaction(database, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      const row = await findServer(transaction, { serverId: input.object.slice(prefix.length) });
      return ok(row === undefined ? [] : secretReferencesOf(row));
    },
  });
}
