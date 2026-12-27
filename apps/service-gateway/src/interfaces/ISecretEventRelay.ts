import type { IEventEnvelope, IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRunningApplication } from "./IRunningApplication.ts";

/**
 * Passes the platform's events about secrets to every replica
 * (`createSecretEventRelay`): the platform delivers each one to a single
 * replica, but all of them keep resolved secrets in memory.
 */
export interface ISecretEventRelay {
  /**
   * Drops what the event makes invalid here and passes it on to the other
   * replicas; an event that concerns no secret does nothing. A failure must
   * fail the delivery, so that the platform delivers the event again.
   */
  readonly publish: (
    event: Pick<IEventEnvelope, "type" | "tenantId" | "data">,
  ) => Promise<IResult<void, IRequestError>>;
  /** Follows the events the replicas pass on, until stopped. */
  readonly start: () => IRunningApplication;
}
