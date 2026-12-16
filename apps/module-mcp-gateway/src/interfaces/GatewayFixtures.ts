import type {
  Approval,
  AuditRecord,
  CatalogVirtualServer,
  Connection,
  KillSwitch,
  Permission,
  RecommendedPermission,
  Reidentification,
  RevealedIdentity,
  Server,
  Template,
  VirtualServer,
  WouldBeDenialsSummary,
} from "@fundusstack/mcp-gateway-sdk";
import type { DirectoryEntry } from "./DirectoryEntry.ts";
import type { FixtureTool } from "./FixtureTool.ts";

/** What the fake gateway of the tests and stories holds. */
export interface GatewayFixtures {
  /** The registered servers. */
  readonly servers: readonly Server[];
  /** The tools of the servers. */
  readonly tools: readonly FixtureTool[];
  /** The virtual servers of the tenant. */
  readonly virtualServers: readonly VirtualServer[];
  /** The catalog templates. */
  readonly templates: readonly Template[];
  /** The approval requests, open and closed. */
  readonly approvals: readonly Approval[];
  /** The grants of the tenant. */
  readonly permissions: readonly Permission[];
  /** The kill switches of the tenant, active and released. */
  readonly killSwitches: readonly KillSwitch[];
  /** The platform's users, teams and service accounts. */
  readonly directory: readonly DirectoryEntry[];
  /** The direct members of each team, by team id. */
  readonly teamMembers: Readonly<Record<string, readonly string[]>>;
  /** The recommended permissions of each server, by server id. */
  readonly recommendations: Readonly<Record<string, readonly RecommendedPermission[]>>;
  /** What enforcement would have blocked in the last seven days, without its range. */
  readonly wouldBeDenials: Omit<WouldBeDenialsSummary, "from" | "to">;
  /** The session's personal connections. */
  readonly connections: readonly Connection[];
  /** The catalog as the session sees it, without the MCP URL the SDK adds. */
  readonly catalog: readonly Omit<CatalogVirtualServer, "mcpUrl">[];
  /** The audit log, newest first. */
  readonly auditRecords: readonly AuditRecord[];
  /** The re-identifications of pseudonyms in the audit log. */
  readonly reidentifications: readonly Reidentification[];
  /** Who is behind each pseudonym, as a reveal shows it. */
  readonly identities: Readonly<Record<string, Omit<RevealedIdentity, "clients">>>;
}
