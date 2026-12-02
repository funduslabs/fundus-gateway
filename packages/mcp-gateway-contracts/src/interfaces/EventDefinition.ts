import type { z } from "zod";

/** One entry of {@link eventCatalogue}: what an event type carries and who sees it. */
export interface EventDefinition<TData extends z.ZodType = z.ZodType> {
  /** zod schema of `data`. */
  data: TData;
  /**
   * `pseudonymous`: usage by a person, with the actor pseudonymised
   * (`{ type: "user", id: "psn_…", pseudonymous: true }`) or a service
   * account (ADR 0003 §2.4, §2.5). `accountable`: an administrative action
   * or the gateway itself, with the real actor (ADR 0003 §2.3).
   */
  actor: "pseudonymous" | "accountable";
  /**
   * Tenant-wide permissions (`mcp_gateway_<verb>_<noun>`) whose holders see
   * the event in realtime (ADR G-0012 §9.2); {@link eventAudienceOf} turns
   * them into `audience` entries.
   */
  audience: readonly string[];
}
