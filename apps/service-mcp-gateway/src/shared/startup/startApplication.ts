import type { PollingWorker } from "@funduslabs/events-server";
import { setTimeout as sleep } from "node:timers/promises";
import { assertApplicationRole } from "../database/assertApplicationRole.ts";
import { migrateDatabase } from "../database/migrateDatabase.ts";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { assertErasureJournal } from "../pseudonyms/assertErasureJournal.ts";
import { migrateErasureJournal } from "../pseudonyms/migrateErasureJournal.ts";
import type { RunningApplication } from "./interfaces/RunningApplication.ts";
import type { StartTask } from "./interfaces/StartTask.ts";
import { errorFieldsOf } from "../telemetry/errorFieldsOf.ts";

/** First pause before the migrations or the rewrap are tried again, in milliseconds; doubled up to the maximum. */
const FIRST_RETRY_MS = 500;

/** Longest pause between two attempts of the migrations or the rewrap, in milliseconds. */
const MAX_RETRY_MS = 30_000;

/**
 * Starts what runs beside the HTTP server: migrates the database and the
 * erasure journal and checks the application role, tried again with growing pauses until it succeeds
 * (PostgreSQL may come up after the service), then starts this replica's
 * outbox dispatcher and the modules' background workers (`workers`, such
 * as the definition checker) and wraps every data key of the stored
 * secrets with the active master key (`rewrapDataKeys`), so a master key
 * rotation needs only a restart and no secret is encrypted again, and then
 * runs the modules' start tasks (`tasks`, such as moving connections to the
 * data keys), each tried again until it succeeds. The server
 * answers meanwhile; `/health/ready` fails until the database is migrated.
 */
export function startApplication(
  context: ApplicationContext,
  workers: readonly ((context: ApplicationContext) => PollingWorker)[] = [],
  tasks: readonly StartTask[] = [],
): RunningApplication {
  const controller = new AbortController();
  let dispatcher: PollingWorker | undefined;
  let started: PollingWorker[] = [];
  const database = migrateUntilDone(context, controller.signal).then(() => {
    if (controller.signal.aborted) return;
    dispatcher = context.outboxDispatcher.start();
    started = workers.map((start) => start(context));
  });
  const rewrap = database
    .then(() => rewrapDataKeys(context, controller.signal))
    .then(() => runTasks(context, tasks, controller.signal));
  return {
    stop: async () => {
      controller.abort();
      await database;
      await rewrap;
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

/**
 * Wraps the data key of every tenant with the active master key, tried
 * again with growing pauses until it succeeds or the service stops: after a
 * master key rotation (a new `active` key file, or a rotated transit key) the
 * old master key can go once this has run on one replica. A key that is
 * current already stays as it is.
 */
async function rewrapDataKeys(context: ApplicationContext, signal: AbortSignal): Promise<void> {
  const { storedSecrets } = context;
  if (storedSecrets === undefined) return;
  let pauseMs = FIRST_RETRY_MS;
  while (!signal.aborted) {
    try {
      const rewrapped = await storedSecrets.rewrap();
      if (rewrapped > 0) context.logger.info("data keys wrapped with the active master key", { rewrapped });
      return;
    } catch (error) {
      context.logger.warn("data key rewrap failed", { ...errorFieldsOf(error), retryInMs: pauseMs });
    }
    await sleep(pauseMs, undefined, { signal }).catch(() => {});
    pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
  }
}

/** Runs each start task in turn, each tried again with growing pauses until it succeeds or the service stops. */
async function runTasks(
  context: ApplicationContext,
  tasks: readonly StartTask[],
  signal: AbortSignal,
): Promise<void> {
  for (const task of tasks) {
    let pauseMs = FIRST_RETRY_MS;
    while (!signal.aborted) {
      try {
        await task.run(context);
        break;
      } catch (error) {
        context.logger.warn("start task failed", {
          task: task.name,
          ...errorFieldsOf(error),
          retryInMs: pauseMs,
        });
      }
      await sleep(pauseMs, undefined, { signal }).catch(() => {});
      pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
    }
  }
}
