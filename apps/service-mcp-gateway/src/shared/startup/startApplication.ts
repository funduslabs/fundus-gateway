import type { PollingWorker } from "@funduslabs/events-server";
import { setTimeout as sleep } from "node:timers/promises";
import { assertApplicationRole } from "../database/assertApplicationRole.ts";
import { migrateDatabase } from "../database/migrateDatabase.ts";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import type { RunningApplication } from "./interfaces/RunningApplication.ts";

/** First pause before the migrations are tried again, in milliseconds; doubled up to the maximum. */
const FIRST_RETRY_MS = 500;

/** Longest pause between two attempts of the migrations, in milliseconds. */
const MAX_RETRY_MS = 30_000;

/**
 * Starts what runs beside the HTTP server: migrates the database and checks
 * the application role, tried again with growing pauses until it succeeds
 * (PostgreSQL may come up after the service), then starts this replica's
 * outbox dispatcher. The server answers meanwhile; `/health/ready` fails
 * until the database is migrated.
 */
export function startApplication(context: ApplicationContext): RunningApplication {
  const controller = new AbortController();
  let dispatcher: PollingWorker | undefined;
  const database = migrateUntilDone(context, controller.signal).then(() => {
    if (controller.signal.aborted) return;
    dispatcher = context.outboxDispatcher.start();
  });
  return {
    stop: async () => {
      controller.abort();
      await database;
      await dispatcher?.stop();
    },
  };
}

/** Runs the migrations and the role check until they succeed or the service stops. */
async function migrateUntilDone(context: ApplicationContext, signal: AbortSignal): Promise<void> {
  let pauseMs = FIRST_RETRY_MS;
  while (!signal.aborted) {
    try {
      await migrateDatabase({ config: context.config, signal });
      await assertApplicationRole(context);
      context.start.databaseReady = true;
      context.logger.info("database migrated");
      return;
    } catch (error) {
      context.logger.warn("database migrations failed", {
        reason: error instanceof Error ? error.message : String(error),
        retryInMs: pauseMs,
      });
    }
    await sleep(pauseMs, undefined, { signal }).catch(() => {});
    pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
  }
}
