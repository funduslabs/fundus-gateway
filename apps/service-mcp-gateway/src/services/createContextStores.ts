import { type IError, type IResult, ok } from "@fundusstack/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { createValkeyIdempotencyStore, type IRequestError } from "@fundusstack/server";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { loadTemplateCatalog } from "./loadTemplateCatalog.ts";
import { createValkeyConnection } from "./createValkeyConnection.ts";
import { createGatewaySecrets } from "./createGatewaySecrets.ts";
import { createStoredSecrets } from "./createStoredSecrets.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/**
 * The Valkey connection, the start state, the secret providers, the stored
 * secrets, the `Idempotency-Key` store and the catalog templates.
 *
 * @param foundation - The configuration and the logger.
 * @param database - The database pool that stores the data keys.
 * @returns The parts, or the error of the first that cannot be created.
 */
export function createContextStores(
  foundation: Pick<IApplicationContext, "config" | "logger">,
  database: IApplicationContext["database"],
): IResult<
  Pick<
    IApplicationContext,
    | "valkey"
    | "start"
    | "secrets"
    | "secretResolver"
    | "secretSchemes"
    | "storedSecrets"
    | "idempotencyStore"
    | "templates"
  >,
  IError | IRequestError
> {
  const { config, logger } = foundation;
  const valkey = createValkeyConnection(config);
  if (!valkey.isOk) return valkey;
  valkey.value.on("error", (error: Error) => {
    logger.warn("valkey connection failed", errorFieldsOf(error));
  });
  const start = { isDatabaseReady: false };
  const gatewaySecrets = createGatewaySecrets(config, logger);
  if (!gatewaySecrets.isOk) return gatewaySecrets;
  const storedSecrets = createStoredSecrets(config, { database, start });
  if (!storedSecrets.isOk) return storedSecrets;
  const idempotencyStore = createValkeyIdempotencyStore({ valkey: valkey.value, service: SLUG });
  if (!idempotencyStore.isOk) return idempotencyStore;
  const templates = loadTemplateCatalog(config.templates.files);
  if (!templates.isOk) return templates;
  const stores = { storedSecrets: storedSecrets.value, idempotencyStore: idempotencyStore.value };
  return ok({ valkey: valkey.value, start, ...gatewaySecrets.value, ...stores, templates: templates.value });
}
