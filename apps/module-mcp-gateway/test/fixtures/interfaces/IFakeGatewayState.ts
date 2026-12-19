import type {
  Approval,
  AuditRecord,
  Connection,
  KillSwitch,
  Permission,
  Reidentification,
  Server,
  ServerCredentials,
  VirtualServer,
} from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "./FixtureTool.ts";
import type { GatewayFixtures } from "./GatewayFixtures.ts";
import type { IFakeGatewayOptions } from "./IFakeGatewayOptions.ts";

/** What a fake gateway holds and changes in memory, shared by its answers. */
export interface IFakeGatewayState {
  /** The fixtures the gateway started with. */
  readonly fixtures: GatewayFixtures;
  /** The options of `fakeGateway`. */
  readonly options: IFakeGatewayOptions;
  /** The servers, by id. */
  readonly servers: Map<string, Server>;
  /** The tools, by id. */
  readonly tools: Map<string, FixtureTool>;
  /** The virtual servers, by id. */
  readonly virtualServers: Map<string, VirtualServer>;
  /** The approval requests, by id. */
  readonly approvals: Map<string, Approval>;
  /** The grants, by id. */
  readonly grants: Map<string, Permission>;
  /** The kill switches, by id. */
  readonly killSwitches: Map<string, KillSwitch>;
  /** The session's connections, by id. */
  readonly connections: Map<string, Connection>;
  /** The audit log, newest first. */
  readonly auditRecords: readonly AuditRecord[];
  /** The re-identifications, by id. */
  readonly reidentifications: Map<string, Reidentification>;
  /** The exports answered, with their format and filters. */
  readonly exports: { format: string; filter: Record<string, string> }[];
  /** The user the gateway answers as: the test user, or whom `actAs` names. */
  caller: string;
  /** The credentials configured since the start, by server id. */
  readonly credentials: Map<string, ServerCredentials>;
  /** The definition each tool's pin is the hash of, once approved. */
  readonly pinned: Map<string, { definition: Record<string, unknown>; definitionHash: string }>;
  /** The version of each resource with an `ETag`, by key; 1 when missing. */
  readonly versions: Map<string, number>;
  /** The number of the last id the gateway issued. */
  created: number;
  /** Answers of creates by `Idempotency-Key`, with the body they answered. */
  readonly replays: Map<string, { readonly body: string; readonly answer: Response }>;
}
