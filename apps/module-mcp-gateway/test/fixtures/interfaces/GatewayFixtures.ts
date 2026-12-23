import type {
  IApproval,
  IAuditRecord,
  ICatalogVirtualServer,
  IConnection,
  ICredentialMode,
  IKillSwitch,
  IPermission,
  IReadSettings,
  IRecommendedPermission,
  IReidentification,
  IRevealedIdentity,
  IServer,
  ISettingChange,
  ITemplate,
  IVirtualServer,
  IWouldBeDenialsSummary,
} from "@fundusstack/mcp-gateway-sdk";
import type { DirectoryEntry } from "./DirectoryEntry.ts";
import type { FixtureTool } from "./FixtureTool.ts";

/** What the fake gateway of the tests and stories holds. */
export interface GatewayFixtures {
  /** The registered servers. */
  readonly servers: readonly IServer[];
  /** The tools of the servers. */
  readonly tools: readonly FixtureTool[];
  /** The virtual servers of the tenant. */
  readonly virtualServers: readonly IVirtualServer[];
  /** The catalog templates. */
  readonly templates: readonly ITemplate[];
  /** The credential modes the installation offers; without a secret provider no `secret_reference`. */
  readonly credentialModes: readonly ICredentialMode[];
  /** The approval requests, open and closed. */
  readonly approvals: readonly IApproval[];
  /** The grants of the tenant. */
  readonly permissions: readonly IPermission[];
  /** The kill switches of the tenant, active and released. */
  readonly killSwitches: readonly IKillSwitch[];
  /** The platform's users, teams and service accounts. */
  readonly directory: readonly DirectoryEntry[];
  /** The direct members of each team, by team id. */
  readonly teamMembers: Readonly<Record<string, readonly string[]>>;
  /** The recommended permissions of each server, by server id. */
  readonly recommendations: Readonly<Record<string, readonly IRecommendedPermission[]>>;
  /** What enforcement would have blocked in the last seven days, without its range. */
  readonly wouldBeDenials: Omit<IWouldBeDenialsSummary, "from" | "to">;
  /** The session's personal connections. */
  readonly connections: readonly IConnection[];
  /** The catalog as the session sees it, without the MCP URL the SDK adds. */
  readonly catalog: readonly Omit<ICatalogVirtualServer, "mcpUrl">[];
  /** The audit log, newest first. */
  readonly auditRecords: readonly IAuditRecord[];
  /** The re-identifications of pseudonyms in the audit log. */
  readonly reidentifications: readonly IReidentification[];
  /** The gateway settings, and how many people may approve servers. */
  readonly settings: Pick<IReadSettings, "isSecondApproverRequired" | "serverApprovers">;
  /** The changes of the settings, newest first. */
  readonly settingChanges: readonly ISettingChange[];
  /** Who is behind each pseudonym, as a reveal shows it. */
  readonly identities: Readonly<Record<string, Omit<IRevealedIdentity, "clients">>>;
}
