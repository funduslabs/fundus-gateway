import type { Agent } from "node:http";
import type { AddressGuard } from "@fundusstack/server";

/** The guard and checked agent one hop of a request is sent with. */
export interface UpstreamConnection {
  /** The current address guard, for IP literals. */
  readonly guard: AddressGuard;
  /** An agent of that guard for the hop's protocol and connection scope. */
  readonly agent: Agent;
}
