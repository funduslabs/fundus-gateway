import { definePlugin, type H3Event } from "nitro";
import { APPLICATION_CONTEXT_KEY } from "./applicationContextKey.ts";
import { createApplicationContext } from "./shared/createApplicationContext.ts";
import { stopArgumentValidators } from "./modules/mcp/index.ts";
import { startDefinitionChecks } from "./modules/servers/index.ts";
import { startApplication } from "./shared/startup/startApplication.ts";
import { zedTokenStores } from "./zedTokenStores.ts";

/**
 * The one Nitro plugin of the service: creates the application context at
 * start with the modules' ZedToken stores, migrates the database and then
 * starts the outbox dispatcher and the definition checker in the background, attaches the context to
 * every request event and, on shutdown, stops the dispatcher, the upstream
 * client and its address guard, the argument validator's workers, closes the database pool and the Valkey
 * connection and flushes traces and metrics last.
 */
export default definePlugin((nitroApp) => {
  const application = createApplicationContext(zedTokenStores);
  const running = startApplication(application, [startDefinitionChecks]);
  application.logger.info("service started", { version: application.build.version });
  nitroApp.hooks.hook("request", (event) => {
    // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
    (event as H3Event).context[APPLICATION_CONTEXT_KEY] = application;
  });
  nitroApp.hooks.hook("close", async () => {
    application.logger.info("service stopping");
    application.upstreamGuard.close();
    application.upstream.close();
    await stopArgumentValidators();
    try {
      await running.stop();
      await Promise.allSettled([application.database.$client.end({ timeout: 5 }), application.valkey.quit()]);
    } finally {
      await application.telemetry.shutdown();
    }
  });
});
