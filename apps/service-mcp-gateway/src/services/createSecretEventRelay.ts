import {
  attempt,
  attemptSync,
  err,
  eventEnvelopeSchema,
  type IResult,
  ok,
} from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { Valkey } from "iovalkey";
import { setTimeout as sleep } from "node:timers/promises";
import { SECRET_EVENTS_KEY } from "../constants/SECRET_EVENTS_KEY.ts";
import { secretEventTypes } from "../constants/secretEventTypes.ts";
import type { ISecretEventRelay } from "../interfaces/ISecretEventRelay.ts";
import type { ISecretEventRelayContext } from "../interfaces/ISecretEventRelayContext.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** How long an event stays in the stream, in milliseconds: as long as a replica may use a value during an outage. */
const RETENTION_MS = 900_000;

/** How long one read waits for the next event, in milliseconds. */
const READ_BLOCK_MS = 5000;

/** The pause after a failed read, in milliseconds. */
const READ_RETRY_MS = 1000;

/** Most events of one read. */
const READ_COUNT = 100;

/** What travels of an event: it names secrets, never a value. */
const relayedEventSchema = eventEnvelopeSchema.pick({ type: true, tenantId: true, data: true });

/**
 * Creates the relay of secret events between the replicas: a Valkey stream
 * each replica appends to and reads from. A stream needs no pub/sub channel,
 * which the gateway's Valkey user has not, and a replica that lost its
 * connection reads what it missed. Entries go after `RETENTION_MS`.
 *
 * @param context - The Valkey connection, the secret client whose cache follows the events, and the logger.
 * @returns The relay.
 */
export function createSecretEventRelay(context: ISecretEventRelayContext): ISecretEventRelay {
  return {
    publish: async (event) => {
      if (!secretEventTypes.has(event.type)) return ok(undefined);
      context.secretResolver.handleEvent(event);
      const { type, tenantId, data } = event;
      return append(context, JSON.stringify({ type, tenantId, data }));
    },
    start: () => {
      const controller = new AbortController();
      const reader = context.valkey.duplicate({ enableOfflineQueue: true, maxRetriesPerRequest: null });
      // The shared connection reports the outages of Valkey.
      reader.on("error", () => undefined);
      const followed = follow(context, reader, controller.signal);
      return {
        stop: async () => {
          controller.abort();
          reader.disconnect();
          await followed;
        },
      };
    },
  };
}

/** Appends an event to the stream and drops the entries that are too old. */
async function append(
  context: ISecretEventRelayContext,
  event: string,
): Promise<IResult<void, IRequestError>> {
  const { valkey } = context;
  const appended = await attempt(async () => {
    const oldest = Date.now() - RETENTION_MS;
    await valkey.xadd(SECRET_EVENTS_KEY, "MINID", oldest, "*", "event", event);
    await valkey.pexpire(SECRET_EVENTS_KEY, RETENTION_MS);
  });
  if (appended.isOk) return ok(undefined);
  return err({
    code: "unavailable",
    detail: "The event could not be passed on to the other replicas.",
    cause: appended.error,
  });
}

/** Reads the stream from its start, which is short and harmless to repeat, until stopped. */
async function follow(context: ISecretEventRelayContext, reader: Valkey, signal: AbortSignal): Promise<void> {
  let position = "0";
  while (!signal.aborted) {
    const from = position;
    const read = await attempt(() =>
      reader.xread("COUNT", READ_COUNT, "BLOCK", READ_BLOCK_MS, "STREAMS", SECRET_EVENTS_KEY, from),
    );
    if (read.isOk) position = handleEntries(context, read.value?.[0]?.[1] ?? []) ?? position;
    else await pauseAfterFailure(context, read.error, signal);
  }
}

/** Hands the entries to the secret client; returns the ID of the last one. */
function handleEntries(
  context: ISecretEventRelayContext,
  entries: readonly (readonly [string, readonly string[]])[],
): string | undefined {
  for (const [, [, text = ""]] of entries) {
    const json = attemptSync((): unknown => JSON.parse(text));
    const event = relayedEventSchema.safeParse(json.isOk ? json.value : undefined);
    if (event.success) context.secretResolver.handleEvent(event.data);
  }
  return entries.at(-1)?.[0];
}

/** Logs a failed read, unless the relay stops, and waits before the next. */
async function pauseAfterFailure(
  context: ISecretEventRelayContext,
  error: unknown,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) return;
  context.logger.warn("secret events not read", errorFieldsOf(error));
  await attempt(() => sleep(READ_RETRY_MS, undefined, { signal }));
}
