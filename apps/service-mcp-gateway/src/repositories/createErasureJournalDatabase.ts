import { attemptSync, err, type IError, type IResult } from "@fundusstack/platform-sdk/core";
import postgres from "postgres";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";

/** How long one statement of the journal may take, so a slow journal fails calls instead of holding their transactions. */
const STATEMENT_TIMEOUT_MS = 5_000;

/** How long connecting to the journal may take, in seconds. */
const CONNECT_TIMEOUT_S = 5;

/**
 * The pool of the erasure journal's application role, as
 * large as the gateway's own: `assign` reads the journal on every call of
 * a person, inside the call's tenant transaction, so its statements are
 * bounded in time. It connects lazily, on the first query; a URL the driver
 * cannot parse fails without repeating it.
 *
 * @param config - The gateway's configuration: the journal's URL and the pool size of `database`.
 * @returns The journal's connection pool, or `invalid_config` when the URL cannot be parsed.
 */
export function createErasureJournalDatabase(
  config: Pick<IGatewayConfig, "audit" | "database">,
): IResult<postgres.Sql, IError<"invalid_config">> {
  const created = attemptSync(() => {
    return postgres(config.audit.erasureJournal.url, {
      max: config.database.poolSize,
      connect_timeout: CONNECT_TIMEOUT_S,
      onnotice: () => {},
      connection: {
        application_name: "service-mcp-gateway-journal",
        statement_timeout: STATEMENT_TIMEOUT_MS,
      },
    });
  });
  return created.isOk ? created : err(invalidConnectionUrl("products.mcp-gateway.audit.erasureJournal.url"));
}
