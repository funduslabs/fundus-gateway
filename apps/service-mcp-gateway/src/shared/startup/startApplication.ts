import type { PollingWorker } from "@funduslabs/events-server";
import { setTimeout as sleep } from "node:timers/promises";
import { assertApplicationRole } from "../database/assertApplicationRole.ts";
import { migrateDatabase } from "../database/migrateDatabase.ts";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { assertErasureJournal } from "../pseudonyms/assertErasureJournal.ts";
import { migrateErasureJournal } from "../pseudonyms/migrateErasureJournal.ts";
import type { RunningApplication } from "./interfaces/RunningApplication.ts";
import { errorFieldsOf } from "../telemetry/errorFieldsOf.ts";

/** First pause before the migrations are tried again, in milliseconds; doubled up to the maximum. */
const FIRST_RETRY_MS = 500;

/** Longest pause between two attempts of the migrations, in milliseconds. */
const MAX_RETRY_MS = 30_000;

/**
 * Starts what runs beside the HTTP server: migrates the database and the
 * erasure journal and checks the application role, tried again with growing pauses until it succeeds
 * (PostgreSQL may come up after the service), then starts this replica's
 * outbox dispatcher and the modules' background workers (`workers`, such
 * as the definition checker). The server answers meanwhile; `/health/ready` fails
 * until the database is migrated.
 */
export function startApplication(
  context: ApplicationContext,
  workers: readonly ((context: ApplicationContext) => PollingWorker)[] = [],
): RunningApplication {
  const controller = new AbortController();
  let dispatcher: PollingWorker | undefined;
  let started: PollingWorker[] = [];
  const database = migrateUntilDone(context, controller.signal).then(() => {
    if (controller.signal.aborted) return;
    dispatcher = context.outboxDispatcher.start();
    started = workers.map((start) => start(context));
  });
  return {
    stop: async () => {
      controller.abort();
      await database;
      await Promise.all(started.map((worker) => worker.stop()));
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
      const journal = await migrateErasureJournal({ config: context.config, signal });
      await assertErasureJournal(context.erasureJournalDatabase, journal);
      await assertApplicationRole(context);
      context.start.databaseReady = true;
      context.logger.info("database migrated");
      return;
    } catch (error) {
      context.logger.warn("database migrations failed", {
        ...errorFieldsOf(error),
        retryInMs: pauseMs,
      });
    }
    await sleep(pauseMs, undefined, { signal }).catch(() => {});
    pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
  }
}
