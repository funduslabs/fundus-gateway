import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IReadinessCheck, IRequestError } from "@fundusstack/server-sdk/http";
import type { Valkey } from "iovalkey";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import { withTimeout } from "./withTimeout.ts";

/**
 * Pings Valkey once the connection is ready, within `timeoutMs`. Commands
 * fail at once while it is not (no offline queue), so the check waits for a
 * connection that is still being made, e.g. right after start, and removes
 * its listener when it ends, so probes during an outage leave none behind.
 */
async function pingWhenReady(valkey: Valkey, timeoutMs: number): Promise<IResult<void, IRequestError>> {
  let onReady: (() => void) | undefined;
  const ready =
    valkey.status === "ready"
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          onReady = resolve;
          valkey.once("ready", onReady);
        });
  const answered = await withTimeout(
    ready.then(() => valkey.ping()),
    timeoutMs,
  );
  if (onReady !== undefined) valkey.removeListener("ready", onReady);
  return answered.isOk ? ok(undefined) : answered;
}

/**
 * Readiness of Valkey: it is connected and answers `PING`.
 *
 * @param context - The Valkey connection and the configuration with the readiness timeout.
 * @returns The check `valkey:connection`.
 */
export function createValkeyReadinessCheck(
  context: Pick<IApplicationContext, "valkey" | "config">,
): IReadinessCheck {
  return readinessCheckOf("valkey:connection", () =>
    pingWhenReady(context.valkey, context.config.durations.readinessTimeout),
  );
}
