import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";

/** A stored tool with what a `tools/call` needs of it and of its server. */
export interface ICallableTool {
  /** UUIDv7. */
  readonly toolId: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** The tool's name at the server. */
  readonly name: string;
  /** `pending_approval`, `approved`, `changed` or `rejected`; only `approved` is served. */
  readonly status: string;
  /** The pinned definition; `null` until one is approved. */
  readonly approvedDefinition: Readonly<Record<string, unknown>> | null;
  /** The pinned hash; `null` until a definition is approved. */
  readonly approvedDefinitionHash: string | null;
  /** When the pinned definition was approved; a new approval of the same definition changes it. */
  readonly approvedAt: Date | null;
  /** Whether a kill switch stops the tool or its server, from its trigger until SpiceDB confirmed its release. */
  readonly isStopped: boolean;
  /** The server's status; only `approved` is available. */
  readonly serverStatus: string;
  /** Whether the server is in observe mode in PostgreSQL: `tool#admit` without `tool#call` admits a call only then. */
  readonly isServerObserved: boolean;
  /** The server's MCP endpoint. */
  readonly serverUrl: string;
  /** How the target system is reached (`credentialModes`). */
  readonly credentialMode: string;
  /** The configured credential of a `secret_reference`, `dynamic_secret` or `stored_secret` server; `undefined` while none is. */
  readonly credential: IServerCredential | undefined;
  /** When the server's credential or OAuth configuration last changed. */
  readonly credentialUpdatedAt: Date | null;
  /** When the server's tools were last listed in full; `null` before the first listing. */
  readonly checkedAt: Date | null;
}
