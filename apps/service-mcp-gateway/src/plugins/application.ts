import { ok } from "@fundusstack/core";
import { definePlugin, type H3Event } from "nitro";
import { applicationContextKey } from "../constants/applicationContextKey.ts";
import { restoreApiPrefix } from "../services/restoreApiPrefix.ts";
import { createApplicationContext } from "../services/createApplicationContext.ts";
import { moveConnectionsToDataKeys } from "../modules/connections/services/moveConnectionsToDataKeys.ts";
import { personalCredentialHeadersOf } from "../modules/connections/services/personalCredentialHeadersOf.ts";
import { stopArgumentValidators } from "../modules/mcp/services/stopArgumentValidators.ts";
import { startAuditSweeper } from "../modules/audit/services/startAuditSweeper.ts";
import { startReidentificationSweeper } from "../modules/reidentifications/services/startReidentificationSweeper.ts";
import { startDefinitionChecks } from "../modules/servers/services/startDefinitionChecks.ts";
import { startApplication } from "../services/startApplication.ts";
import { zedTokenStores } from "../constants/zedTokenStores.ts";

/**
 * The one Nitro plugin of the service: creates the application context at
 * start with the modules' ZedToken stores, migrates the database and then
 * moves people's tokens to the data keys of their tenants and starts the outbox dispatcher, the definition checker, the audit sweeper and the re-identification sweeper in the background, attaches the context to
 * every request event, gives a request the platform proxy forwarded
 * without `/api/mcp-gateway` its prefix back and, on shutdown, stops the dispatcher, the upstream
 * client and its address guard, the argument validator's workers, closes the database pools and the Valkey
 * connection and flushes traces and metrics last.
 */
export default definePlugin((nitroApp) => {
  const created = createApplicationContext(zedTokenStores);
  // The service cannot start with invalid configuration; Nitro reports the error and exits.
  if (!created.isOk) throw new Error(created.error.detail, { cause: created.error.cause });
  const application = created.value;
  const running = startApplication(
    application,
    [
      (context) => startDefinitionChecks(context, personalCredentialHeadersOf),
      startAuditSweeper,
      startReidentificationSweeper,
    ],
    [
      {
        name: "move connections to data keys",
        run: async (context) => {
          const moved = await moveConnectionsToDataKeys(context);
          if (!moved.isOk) return moved;
          if (moved.value > 0) context.logger.info("connections moved to data keys", { moved: moved.value });
          return ok(undefined);
        },
      },
    ],
  );
  application.logger.info("service started", { version: application.build.version });
  nitroApp.hooks.hook("request", (event) => {
    // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
    (event as H3Event).context[applicationContextKey] = application;
    restoreApiPrefix(event as H3Event);
  });
  nitroApp.hooks.hook("close", async () => {
    application.logger.info("service stopping");
    application.upstream.close();
    await stopArgumentValidators();
    try {
      await running.stop();
      await Promise.allSettled([
        application.database.$client.end({ timeout: 5 }),
        application.exportDatabase.$client.end({ timeout: 5 }),
        application.erasureJournalDatabase.end({ timeout: 5 }),
        application.valkey.quit(),
        application.platform.close(),
        application.wayOut.close(),
      ]);
    } finally {
      await application.telemetry.shutdown();
    }
  });
});
