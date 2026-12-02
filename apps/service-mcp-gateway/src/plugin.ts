import { definePlugin, type H3Event } from "nitro";
import { APPLICATION_CONTEXT_KEY } from "./applicationContextKey.ts";
import { createApplicationContext } from "./shared/createApplicationContext.ts";

/**
 * The one Nitro plugin of the service: creates the application context at
 * start, attaches it to every request event and, on shutdown, stops the
 * upstream client and its address guard, closes the database pool and the
 * Valkey connection and flushes traces and metrics
 * last. Background workers (the outbox dispatcher) start and stop here too.
 */
export default definePlugin((nitroApp) => {
  const application = createApplicationContext();
  application.logger.info("service started", { version: application.build.version });
  nitroApp.hooks.hook("request", (event) => {
    // Nitro passes the H3Event of the request, typed by its `HTTPEvent` interface.
    (event as H3Event).context[APPLICATION_CONTEXT_KEY] = application;
  });
  nitroApp.hooks.hook("close", async () => {
    application.logger.info("service stopping");
    application.upstreamGuard.close();
    application.upstream.close();
    try {
      await Promise.allSettled([application.database.end({ timeout: 5 }), application.valkey.quit()]);
    } finally {
      await application.telemetry.shutdown();
    }
  });
});
