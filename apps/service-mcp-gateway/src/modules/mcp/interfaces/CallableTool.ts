import type { ServerCredential } from "../../servers/index.ts";

/** A stored tool with what a `tools/call` needs of it and of its server (ADR 0002 §2.6 step 6). */
export interface CallableTool {
  /** `tol_…`. */
  readonly toolId: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** The tool's name at the server. */
  readonly name: string;
  /** `pending_approval`, `approved`, `changed` or `rejected` (ADR 0013 §2); only `approved` is served. */
  readonly status: string;
  /** The pinned definition; `null` until one is approved. */
  readonly approvedDefinition: Readonly<Record<string, unknown>> | null;
  /** The pinned hash; `null` until a definition is approved. */
  readonly approvedDefinitionHash: string | null;
  /** When the pinned definition was approved; a new approval of the same definition changes it. */
  readonly approvedAt: Date | null;
  /** Whether a kill switch stops the tool or its server, from its trigger until SpiceDB confirmed its release (ADR 0023). */
  readonly stopped: boolean;
  /** The server's status; only `approved` is available (ADR 0009). */
  readonly serverStatus: string;
  /** Whether the server is in observe mode in PostgreSQL (ADR 0026 §2): `tool#admit` without `tool#call` admits a call only then. */
  readonly serverObserved: boolean;
  /** The server's MCP endpoint. */
  readonly serverUrl: string;
  /** How the target system is reached (`credentialModes`). */
  readonly credentialMode: string;
  /** The server's configured credential of a `secret_reference` or `dynamic_secret` server; `undefined` while none is (ADR 0019). */
  readonly credential: ServerCredential | undefined;
  /** When the server's credential or OAuth configuration last changed (ADR 0025 §2). */
  readonly credentialUpdatedAt: Date | null;
  /** When the server's tools were last listed in full; `null` before the first listing (ADR 0002 §4.4). */
  readonly checkedAt: Date | null;
}
