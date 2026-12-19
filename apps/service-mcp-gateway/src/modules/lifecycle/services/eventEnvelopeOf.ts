import type { EventEnvelope } from "@fundusstack/core";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";

/**
 * The parsed platform event as the `EventEnvelope` of `@fundusstack/core`:
 * zod types an optional member as `T | undefined`, the envelope leaves it
 * out, so an absent `audience` or `traceparent` stays absent.
 *
 * @param event - The verified platform event.
 * @returns The same members as an `EventEnvelope`.
 */
export function eventEnvelopeOf(event: IPlatformEvent): EventEnvelope {
  const { audience, traceparent, ...members } = event;
  return {
    ...members,
    ...(audience === undefined ? {} : { audience }),
    ...(traceparent === undefined ? {} : { traceparent }),
  };
}
