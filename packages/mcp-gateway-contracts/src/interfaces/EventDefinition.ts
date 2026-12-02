import type { z } from "zod";

/** One entry of {@link eventCatalogue}: what an event type carries, who causes it and who sees it. */
export interface EventDefinition<TData extends z.ZodType = z.ZodType> {
  /** zod schema of `data`. */
  data: TData;
  /**
   * Who may be the actor, by id only and without a display name:
   * `pseudonym` is a user as `{ type: "user", id: "psn_…", pseudonymous: true }`
   * (usage, ADR 0003 §2.4, §2.5); `user` is a real user (`usr_…`, an
   * administrative action, ADR 0003 §2.3); `service_account` is `sac_…`;
   * `system` is the gateway itself (`{ type: "system", id: "fundus-mcp-gateway" }`).
   */
  actors: readonly ("pseudonym" | "user" | "service_account" | "system")[];
  /**
   * Tenant-wide permissions (`mcp_gateway_<verb>_<noun>`) whose holders see
   * the event in realtime (ADR G-0012 §9.2); {@link eventAudienceOf} turns
   * them into `audience` entries.
   */
  audience: readonly string[];
}
