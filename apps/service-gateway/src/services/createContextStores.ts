import { type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SLUG } from "@fundusstack/gateway-sdk/contracts";
import { createValkeyIdempotencyStore, type IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { loadTemplateCatalog } from "./loadTemplateCatalog.ts";
import { createValkeyConnection } from "./createValkeyConnection.ts";
import { createSecretServices } from "./createSecretServices.ts";
import { createTenantKeys } from "./createTenantKeys.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/**
 * The Valkey connection, the start state, the client and the bindings of
 * platform secrets with the relay of their events, the data keys of the tenants, the
 * `Idempotency-Key` store and the catalog templates.
 *
 * @param foundation - The configuration, the logger, the platform and the gateway's credentials.
 * @param databases - The database pool and the pool of the data keys.
 * @returns The parts, or the error of the first that cannot be created.
 */
export function createContextStores(
  foundation: Pick<IApplicationContext, "config" | "logger" | "platform" | "serviceCredentials">,
  databases: Pick<IApplicationContext, "database" | "dataKeyDatabase">,
): IResult<
  Pick<
    IApplicationContext,
    | "valkey"
    | "start"
    | "secretResolver"
    | "secretBinder"
    | "secretEvents"
    | "tenantKeys"
    | "idempotencyStore"
    | "templates"
  >,
  IError | IRequestError
> {
  const { config, logger } = foundation;
  const { database, dataKeyDatabase } = databases;
  const valkey = createValkeyConnection(config);
  if (!valkey.isOk) return valkey;
  valkey.value.on("error", (error: Error) => {
    logger.warn("valkey connection failed", errorFieldsOf(error));
  });
  const start = { isDatabaseReady: false };
  const tenantKeys = createTenantKeys(config, { database: dataKeyDatabase, start });
  if (!tenantKeys.isOk) return tenantKeys;
  const idempotencyStore = createValkeyIdempotencyStore({ valkey: valkey.value, service: SLUG });
  if (!idempotencyStore.isOk) return idempotencyStore;
  const templates = loadTemplateCatalog(config.templates.files);
  if (!templates.isOk) return templates;
  const stores = { tenantKeys: tenantKeys.value, idempotencyStore: idempotencyStore.value };
  return ok({
    valkey: valkey.value,
    start,
    ...createSecretServices({ ...foundation, valkey: valkey.value }, { database, start }),
    ...stores,
    templates: templates.value,
  });
}
