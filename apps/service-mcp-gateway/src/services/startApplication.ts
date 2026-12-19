import { attempt, err, type IError, type IResult } from "@fundusstack/core";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { PollingWorker } from "@fundusstack/events-server";
import { setTimeout as sleep } from "node:timers/promises";
import { assertApplicationRole } from "../repositories/assertApplicationRole.ts";
import { migrateDatabase } from "../repositories/migrateDatabase.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { assertErasureJournal } from "../repositories/assertErasureJournal.ts";
import { migrateErasureJournal } from "../repositories/migrateErasureJournal.ts";
import type { IRunningApplication } from "../interfaces/IRunningApplication.ts";
import type { IStartTask } from "../interfaces/IStartTask.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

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
 * answers meanwhile; `/api/mcp-gateway/v1/health/ready` fails until the database is migrated.
 *
 * @param context - The application context.
 * @param workers - The starters of the modules' background workers; none by default.
 * @param tasks - The modules' start tasks; none by default.
 * @returns The running application, whose `stop` aborts the start and stops the workers and the dispatcher.
 */
export function startApplication(
  context: IApplicationContext,
  workers: readonly ((context: IApplicationContext) => PollingWorker)[] = [],
  tasks: readonly IStartTask[] = [],
): IRunningApplication {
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
async function migrateUntilDone(context: IApplicationContext, signal: AbortSignal): Promise<void> {
  let pauseMs = FIRST_RETRY_MS;
  while (!signal.aborted) {
    const migrated = await migrateOnce(context, signal);
    if (migrated.isOk) {
      context.start.isDatabaseReady = true;
      context.logger.info("database migrated");
      return;
    }
    context.logger.warn("database migrations failed", {
      ...errorFieldsOf(migrated.error.cause ?? migrated.error),
      retryInMs: pauseMs,
    });
    await pause(pauseMs, signal);
    pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
  }
}

/** Runs the migrations of both databases and checks both application roles. */
async function migrateOnce(
  context: IApplicationContext,
  signal: AbortSignal,
): Promise<IResult<void, IError>> {
  const migrated = await migrateDatabase({ config: context.config, signal });
  if (!migrated.isOk) return migrated;
  const journal = await migrateErasureJournal({ config: context.config, signal });
  if (!journal.isOk) return journal;
  const asserted = await assertErasureJournal(context.erasureJournalDatabase, journal.value);
  if (!asserted.isOk) return asserted;
  return assertApplicationRole(context);
}

/** Waits `ms`, or less when the service stops. */
async function pause(ms: number, signal: AbortSignal): Promise<void> {
  await attempt(() => sleep(ms, undefined, { signal }));
}

/**
 * Wraps the data key of every tenant with the active master key, tried
 * again with growing pauses until it succeeds or the service stops: after a
 * master key rotation (a new `active` key file, or a rotated transit key) the
 * old master key can go once this has run on one replica. A key that is
 * current already stays as it is.
 */
async function rewrapDataKeys(context: IApplicationContext, signal: AbortSignal): Promise<void> {
  const { storedSecrets } = context;
  let pauseMs = FIRST_RETRY_MS;
  while (!signal.aborted) {
    const rewrapped = await storedSecrets.rewrap();
    if (rewrapped.isOk) {
      if (rewrapped.value > 0) {
        context.logger.info("data keys wrapped with the active master key", { rewrapped: rewrapped.value });
      }
      return;
    }
    context.logger.warn("data key rewrap failed", {
      ...errorFieldsOf(rewrapped.error.cause ?? rewrapped.error),
      retryInMs: pauseMs,
    });
    await pause(pauseMs, signal);
    pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
  }
}

/** Runs each start task in turn, each tried again with growing pauses until it succeeds or the service stops. */
async function runTasks(
  context: IApplicationContext,
  tasks: readonly IStartTask[],
  signal: AbortSignal,
): Promise<void> {
  for (const task of tasks) {
    let pauseMs = FIRST_RETRY_MS;
    while (!signal.aborted) {
      const ran = await attempt(() => task.run(context));
      const result = ran.isOk ? ran.value : err(requestErrorOf(ran.error));
      if (result.isOk) break;
      context.logger.warn("start task failed", {
        task: task.name,
        ...errorFieldsOf(result.error.cause ?? result.error),
        retryInMs: pauseMs,
      });
      await pause(pauseMs, signal);
      pauseMs = Math.min(pauseMs * 2, MAX_RETRY_MS);
    }
  }
}
