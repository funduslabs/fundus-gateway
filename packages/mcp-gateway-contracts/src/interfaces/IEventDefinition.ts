import type { z } from "zod";

/** One entry of {@link eventCatalogue}: what an event type carries, who causes it and who sees it. */
export interface IEventDefinition<TData extends z.ZodType = z.ZodType> {
  /** zod schema of `data`. */
  readonly data: TData;
  /**
   * Who may be the actor, by id only and without a display name:
   * `pseudonym` is a user with a pseudonym as id, `{ type: "user", id: "psn_…" }`
   * (usage); `user` is a real user (its UUIDv7, an
   * administrative action); `service_account` is its UUIDv7;
   * `system` is the gateway itself (`{ type: "system" }`).
   */
  readonly actors: readonly ("pseudonym" | "user" | "service_account" | "system")[];
  /**
   * Tenant-wide permissions (`mcp_gateway_<verb>_<noun>`) whose holders see
   * the event in realtime; {@link eventAudienceOf} turns
   * them into `audience` entries.
   */
  readonly audience: readonly string[];
}
