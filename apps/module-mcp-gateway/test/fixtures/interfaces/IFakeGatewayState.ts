import type {
  IApproval,
  IAuditRecord,
  IConnection,
  IKillSwitch,
  IPermission,
  IReidentification,
  IServer,
  IServerCredentials,
  ISettingChange,
  ITour,
  IVirtualServer,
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
  readonly servers: Map<string, IServer>;
  /** The tools, by id. */
  readonly tools: Map<string, FixtureTool>;
  /** The virtual servers, by id. */
  readonly virtualServers: Map<string, IVirtualServer>;
  /** The approval requests, by id. */
  readonly approvals: Map<string, IApproval>;
  /** The grants, by id. */
  readonly grants: Map<string, IPermission>;
  /** The kill switches, by id. */
  readonly killSwitches: Map<string, IKillSwitch>;
  /** The session's connections, by id. */
  readonly connections: Map<string, IConnection>;
  /** The audit log, newest first. */
  auditRecords: readonly IAuditRecord[];
  /** The re-identifications, by id. */
  readonly reidentifications: Map<string, IReidentification>;
  /** The exports answered, with their format and filters. */
  readonly exports: { format: string; filter: Record<string, string> }[];
  /** The user the gateway answers as: the test user, or whom `actAs` names. */
  caller: string;
  /** The credentials configured since the start, by server id. */
  readonly credentials: Map<string, IServerCredentials>;
  /** The definition each tool's pin is the hash of, once approved. */
  readonly pinned: Map<string, { definition: Record<string, unknown>; definitionHash: string }>;
  /** Whether a server needs the approval of a second person. */
  isSecondApproverRequired: boolean;
  /** The changes of the settings, newest first. */
  readonly settingChanges: ISettingChange[];
  /** How far the session got in the guided tour. */
  tour: Omit<ITour, "id">;
  /** The version of each resource with an `ETag`, by key; 1 when missing. */
  readonly versions: Map<string, number>;
  /** The number of the last id the gateway issued. */
  created: number;
  /** Answers of creates by `Idempotency-Key`, with the body they answered. */
  readonly replays: Map<string, { readonly body: string; readonly answer: Response }>;
}
