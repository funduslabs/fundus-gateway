import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";
import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { ARGUMENT_VALIDATOR_SOURCE } from "../constants/ARGUMENT_VALIDATOR_SOURCE.ts";
import { ARGUMENT_VALIDATOR_POOL_SIZE } from "../constants/ARGUMENT_VALIDATOR_POOL_SIZE.ts";
import type { IArgumentValidatorWorker } from "../interfaces/IArgumentValidatorWorker.ts";
import type { IArgumentValidatorMessage } from "../interfaces/IArgumentValidatorMessage.ts";
import { useArgumentValidatorPool } from "../clients/useArgumentValidatorPool.ts";

/** The longest one validation may take, compilation included; the worker is replaced after it. */
const DEADLINE_MS = 1000;

/** The longest a new worker may take to load its validator before it counts as failed. */
const START_DEADLINE_MS = 10_000;

/** Compiled input schemas a worker keeps, by pinned hash; the least recently used is dropped beyond this. */
const MAX_COMPILED = 1000;

/** Most failing paths named in one refusal. */
const MAX_PATHS = 20;

/**
 * Validates a tool call's arguments against the pinned input schema
 * and returns the failing argument paths as
 * JSON pointers (`""` for the arguments as a whole), at most 20; none when
 * they are valid. Validation runs in a pool of worker threads, so no
 * pinned schema can hold the event loop of the gateway (a pattern that
 * backtracks, `uniqueItems` over large arrays): a validation that takes
 * longer than a second ends its worker and answers `isTimedOut`. The second
 * starts once the worker has loaded its validator; a worker that does not
 * within 10 s also answers `isTimedOut`. A schema is
 * compiled once per pinned hash and worker. A pinned schema that cannot be
 * compiled or is asynchronous admits no call: `unusable` says why.
 *
 * @param pin - The pinned definition's hash and input schema; a missing or non-object schema takes any object.
 * @param args - The arguments of the call.
 * @returns The failing paths (empty when valid), `isTimedOut`, `unusable`, or an error when the worker failed.
 */
export async function argumentErrorsOf(
  pin: { readonly hash: string; readonly inputSchema: unknown },
  args: Readonly<Record<string, unknown>>,
): Promise<
  IResult<
    { readonly paths: readonly string[] } | { readonly isTimedOut: true } | { readonly unusable: string },
    IRequestError
  >
> {
  // A worker that cannot start, fails or exits rejects its validations.
  const answered = await attempt(() => validate(pin, args));
  if (!answered.isOk) return err(requestErrorOf(answered.error));
  const answer = answered.value;
  if (answer === undefined) return ok({ isTimedOut: true });
  if (answer.unusable !== undefined) return ok({ unusable: answer.unusable });
  return ok({ paths: answer.paths ?? [] });
}

/** The answer of a worker to one validation; `undefined` when it took too long. */
async function validate(
  pin: { readonly hash: string; readonly inputSchema: unknown },
  args: Readonly<Record<string, unknown>>,
): Promise<{ readonly paths?: readonly string[]; readonly unusable?: string } | undefined> {
  const pool = useArgumentValidatorPool();
  const id = pool.nextId();
  const slot = id % ARGUMENT_VALIDATOR_POOL_SIZE;
  const entry = pool.workers.get(slot) ?? startWorker(slot);
  // Starting a worker is not part of the deadline: a busy host may take longer than one validation may.
  if (!(await entry.ready)) {
    stopWorker(slot, entry);
    return undefined;
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      // A runaway validation cannot be interrupted otherwise; its worker's other validations end with it.
      stopWorker(slot, entry);
      resolve(undefined);
    }, DEADLINE_MS);
    entry.pending.set(id, { resolve, reject, timer });
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker thread, not a window
    entry.worker.postMessage({ id, hash: pin.hash, schema: schemaOf(pin.inputSchema), args });
  });
}

/** Starts the worker of a slot. */
function startWorker(slot: number): IArgumentValidatorWorker {
  const worker = new Worker(ARGUMENT_VALIDATOR_SOURCE, {
    eval: true,
    workerData: {
      ajvPath: createRequire(import.meta.url).resolve("ajv/dist/2020.js"),
      maxCompiled: MAX_COMPILED,
      maxPaths: MAX_PATHS,
    },
  });
  // The pool never keeps the process alive.
  worker.unref();
  const { ready, started } = readinessOf();
  const entry: IArgumentValidatorWorker = { worker, pending: new Map(), ready };
  worker.on("message", (message: IArgumentValidatorMessage) => {
    if (message.isReady === true) {
      started(true);
      return;
    }
    settle(entry, message);
  });
  const fail = (error: unknown): void => {
    started(false);
    failWorker(slot, entry, error);
  };
  worker.on("error", fail);
  worker.on("exit", (code) => fail(new Error(`The argument validator exited with ${code}.`)));
  useArgumentValidatorPool().workers.set(slot, entry);
  return entry;
}

/**
 * The promise that settles once a new worker has loaded its validator, and the function that settles it.
 *
 * @returns `ready`, `false` after the start deadline, and `started`, which settles it earlier.
 */
function readinessOf(): {
  readonly ready: Promise<boolean>;
  readonly started: (isLoaded: boolean) => void;
} {
  let started: (isLoaded: boolean) => void = () => {};
  const ready = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), START_DEADLINE_MS);
    timer.unref();
    started = (isLoaded) => {
      clearTimeout(timer);
      resolve(isLoaded);
    };
  });
  return { ready, started };
}

/**
 * Settles the validation that a worker's message answers; a message of a validation no longer waiting is dropped.
 *
 * @param entry - The worker that answered.
 * @param message - Its answer.
 */
function settle(entry: IArgumentValidatorWorker, message: IArgumentValidatorMessage): void {
  const pending = entry.pending.get(message.id);
  if (pending === undefined) return;
  entry.pending.delete(message.id);
  clearTimeout(pending.timer);
  pending.resolve(message);
}

/**
 * Frees the slot of a worker that failed or exited and rejects its validations.
 *
 * @param slot - The slot of the worker.
 * @param entry - The worker.
 * @param error - Why it failed.
 */
function failWorker(slot: number, entry: IArgumentValidatorWorker, error: unknown): void {
  const { workers } = useArgumentValidatorPool();
  if (workers.get(slot) === entry) workers.delete(slot);
  for (const pending of entry.pending.values()) {
    clearTimeout(pending.timer);
    pending.reject(error);
  }
  entry.pending.clear();
}

/** Ends a worker whose validation ran past the deadline; the slot starts a new one on demand. */
function stopWorker(slot: number, entry: IArgumentValidatorWorker): void {
  const { workers } = useArgumentValidatorPool();
  if (workers.get(slot) === entry) workers.delete(slot);
  // Its other validations could not finish in time either.
  for (const pending of entry.pending.values()) {
    clearTimeout(pending.timer);
    pending.resolve(undefined);
  }
  entry.pending.clear();
  void entry.worker.terminate();
}

/** The input schema as a schema; a tool without one takes any object (MCP requires `type: object`). */
function schemaOf(inputSchema: unknown): unknown {
  if (typeof inputSchema === "boolean") return inputSchema;
  if (typeof inputSchema === "object" && inputSchema !== null && !Array.isArray(inputSchema))
    return inputSchema;
  return { type: "object" };
}
