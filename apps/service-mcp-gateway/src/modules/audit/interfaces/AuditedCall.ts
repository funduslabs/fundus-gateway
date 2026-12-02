/**
 * What the call path knows of a call when it records it (ADR 0003 §1):
 * the route, the item as far as it resolved, and the request. Fields of
 * an item that did not resolve are absent.
 */
export interface AuditedCall {
  /** When the gateway accepted the request. */
  readonly startedAt: Date;
  /** The virtual server of the route. */
  readonly virtualServerId: string;
  /** The method; only `tools/call` is served so far. */
  readonly method: "tools/call";
  /** The type of the item. */
  readonly itemType: "tool";
  /** The upstream server of the item. */
  readonly serverId?: string;
  /** The tool id. */
  readonly itemId?: string;
  /** The exposed name. */
  readonly exposedName?: string;
  /** The tool's name at its server. */
  readonly upstreamName?: string;
  /** The pinned definition hash the call is served under. */
  readonly definitionHash?: string;
  /** How the target system is reached: `personal`, `shared` or `none`. */
  readonly credentialKind?: "personal" | "shared" | "none";
  /** Size of the client's request body. */
  readonly requestBytes: number;
}
