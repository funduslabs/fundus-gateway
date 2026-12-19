import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";
import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { argumentValidatorSource } from "../constants/argumentValidatorSource.ts";

/** Workers that validate side by side. */
const POOL_SIZE = 2;

/** The longest one validation may take, compilation included; the worker is replaced after it. */
const DEADLINE_MS = 1000;

/** The longest a new worker may take to load its validator before it counts as failed. */
const START_DEADLINE_MS = 10_000;

/** Compiled input schemas a worker keeps, by pinned hash; the least recently used is dropped beyond this. */
const MAX_COMPILED = 1000;

/** Most failing paths named in one refusal. */
const MAX_PATHS = 20;

/** One validation waiting for its worker's answer. */
interface Pending {
  readonly resolve: (answer: { readonly paths?: string[]; readonly unusable?: string } | undefined) => void;
  readonly reject: (error: unknown) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** A worker of the pool and the validations it runs. */
interface PoolWorker {
  readonly worker: Worker;
  readonly pending: Map<number, Pending>;
  /** Settles `true` once the worker has loaded its validator, `false` when it failed or took too long to start. */
  readonly ready: Promise<boolean>;
}

const workers: (PoolWorker | undefined)[] = Array.from({ length: POOL_SIZE });
let nextId = 0;

/**
 * Validates a tool call's arguments against the pinned input schema
 * and returns the failing argument paths as
 * JSON pointers (`""` for the arguments as a whole), at most 20; none when
 * they are valid. Validation runs in a pool of worker threads, so no
 * pinned schema can hold the event loop of the gateway (a pattern that
 * backtracks, `uniqueItems` over large arrays): a validation that takes
 * longer than a second ends its worker and answers `timedOut`. The second
 * starts once the worker has loaded its validator; a worker that does not
 * within 10 s also answers `timedOut`. A schema is
 * compiled once per pinned hash and worker. A pinned schema that cannot be
 * compiled or is asynchronous admits no call: `unusable` says why.
 */
export async function argumentErrorsOf(
  pin: { readonly hash: string; readonly inputSchema: unknown },
  args: Readonly<Record<string, unknown>>,
): Promise<
  IResult<
    { readonly paths: readonly string[] } | { readonly timedOut: true } | { readonly unusable: string },
    RequestError
  >
> {
  // A worker that cannot start, fails or exits rejects its validations.
  const answered = await attempt(() => validate(pin, args));
  if (!answered.isOk) return err(requestErrorOf(answered.error));
  const answer = answered.value;
  if (answer === undefined) return ok({ timedOut: true });
  if (answer.unusable !== undefined) return ok({ unusable: answer.unusable });
  return ok({ paths: answer.paths ?? [] });
}

/** The answer of a worker to one validation; `undefined` when it took too long. */
async function validate(
  pin: { readonly hash: string; readonly inputSchema: unknown },
  args: Readonly<Record<string, unknown>>,
): Promise<{ readonly paths?: string[]; readonly unusable?: string } | undefined> {
  const id = nextId++;
  const slot = id % POOL_SIZE;
  const entry = workers[slot] ?? startWorker(slot);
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

/** Ends every worker of the pool, at shutdown; a later validation starts new ones. */
export async function stopArgumentValidators(): Promise<void> {
  const running = workers.filter((entry) => entry !== undefined);
  workers.fill(undefined);
  await Promise.allSettled(running.map((entry) => entry.worker.terminate()));
}

/** Starts the worker of a slot. */
function startWorker(slot: number): PoolWorker {
  const worker = new Worker(argumentValidatorSource, {
    eval: true,
    workerData: {
      ajvPath: createRequire(import.meta.url).resolve("ajv/dist/2020.js"),
      maxCompiled: MAX_COMPILED,
      maxPaths: MAX_PATHS,
    },
  });
  // The pool never keeps the process alive.
  worker.unref();
  let started: (loaded: boolean) => void = () => {};
  const ready = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), START_DEADLINE_MS);
    timer.unref();
    started = (loaded) => {
      clearTimeout(timer);
      resolve(loaded);
    };
  });
  const entry: PoolWorker = { worker, pending: new Map(), ready };
  worker.on(
    "message",
    (message: {
      readonly ready?: boolean;
      readonly id: number;
      readonly paths?: string[];
      readonly unusable?: string;
    }) => {
      if (message.ready === true) {
        started(true);
        return;
      }
      const pending = entry.pending.get(message.id);
      if (pending === undefined) return;
      entry.pending.delete(message.id);
      clearTimeout(pending.timer);
      pending.resolve(message);
    },
  );
  const fail = (error: unknown): void => {
    started(false);
    if (workers[slot] === entry) workers[slot] = undefined;
    for (const pending of entry.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    entry.pending.clear();
  };
  worker.on("error", fail);
  worker.on("exit", (code) => fail(new Error(`The argument validator exited with ${code}.`)));
  workers[slot] = entry;
  return entry;
}

/** Ends a worker whose validation ran past the deadline; the slot starts a new one on demand. */
function stopWorker(slot: number, entry: PoolWorker): void {
  if (workers[slot] === entry) workers[slot] = undefined;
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
