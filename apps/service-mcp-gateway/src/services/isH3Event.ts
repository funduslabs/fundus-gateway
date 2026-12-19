import type { H3Event, HTTPEvent } from "nitro/h3";

/**
 * Whether an event Nitro passes as its `HTTPEvent` interface is the
 * `H3Event` of the request, which carries the request context and URL the
 * gateway's code reads. Nitro passes the `H3Event` to its request hook and
 * its error handler.
 * @param event - The event Nitro passed.
 * @returns `true` when it has the context and URL of an `H3Event`.
 */
export function isH3Event(event: HTTPEvent): event is H3Event {
  return "context" in event && "url" in event;
}
