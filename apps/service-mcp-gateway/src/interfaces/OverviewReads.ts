import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { killSwitchScopes } from "../constants/killSwitchScopes.ts";
import type { AuditTimeRange } from "./AuditTimeRange.ts";
import type { DenialCounts } from "./DenialCounts.ts";
import type { KillSwitchRow } from "./KillSwitchRow.ts";
import type { PendingApprovalCounts } from "./PendingApprovalCounts.ts";
import type { RequestContext } from "./RequestContext.ts";
import type { TenantTransaction } from "./TenantTransaction.ts";
import type { UsageCounts } from "./UsageCounts.ts";

/** Whether the caller may read a part of an overview. */
type ReadCheck = (context: RequestContext) => Promise<IResult<boolean, RequestError>>;

/** The names of a tenant's resources by id. */
type NamesOf = (
  transaction: TenantTransaction,
  ids: readonly string[],
) => Promise<ReadonlyMap<string, string>>;

/**
 * What the overview module reads of the other modules: their counts, lists
 * and names, and whether the caller may read them. The Nitro plugin
 * collects it and the application context carries it, so that the
 * overview module imports no other module (07 Code style § 7.8 (4)).
 */
export interface OverviewReads {
  /** Whether the caller may read kill switches; killSwitches'. */
  readonly canReadKillSwitches: ReadCheck;
  /** Whether the caller may read servers; servers'. */
  readonly canReadServers: ReadCheck;
  /** Whether the caller may manage virtual servers; virtualServers'. */
  readonly canManageVirtualServers: ReadCheck;
  /** Whether the caller may decide re-identifications; reidentifications'. */
  readonly canReidentify: ReadCheck;
  /** The open approval requests, by kind; approvals'. */
  readonly countPendingApprovals: (transaction: TenantTransaction) => Promise<PendingApprovalCounts>;
  /** The re-identifications the person may decide, and the oldest; reidentifications'. */
  readonly countDecidableReidentifications: (
    transaction: TenantTransaction,
    input: { readonly userId: string },
  ) => Promise<{ readonly count: number; readonly oldestCreatedAt: Date | null }>;
  /** The denied calls of a time range; audit's. */
  readonly countDenials: (
    transaction: TenantTransaction,
    input: AuditTimeRange & { readonly limit: number },
  ) => Promise<DenialCounts>;
  /** The calls of a time range; audit's. */
  readonly countUsage: (
    transaction: TenantTransaction,
    input: AuditTimeRange & { readonly limit: number },
  ) => Promise<UsageCounts>;
  /** The kill switches in effect, by scope; killSwitches'. */
  readonly countKillSwitchesInEffect: (
    transaction: TenantTransaction,
  ) => Promise<Readonly<Record<(typeof killSwitchScopes)[number], number>>>;
  /** The newest kill switches in effect; killSwitches'. */
  readonly findKillSwitchesInEffect: (
    transaction: TenantTransaction,
    input: { readonly limit: number },
  ) => Promise<KillSwitchRow[]>;
  /** The blocked servers, counted, with the most recently changed; servers'. */
  readonly findBlockedServers: (
    transaction: TenantTransaction,
    input: { readonly limit: number },
  ) => Promise<{
    readonly count: number;
    readonly servers: readonly { readonly id: string; readonly name: string }[];
  }>;
  /** The names of servers; servers'. */
  readonly findServerNames: NamesOf;
  /** The names of tools; servers'. */
  readonly findToolNames: NamesOf;
  /** The names of virtual servers; virtualServers'. */
  readonly findVirtualServerNames: NamesOf;
}
