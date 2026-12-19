import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { KILL_SWITCH_SCOPES } from "../constants/KILL_SWITCH_SCOPES.ts";
import type { IAuditTimeRange } from "./IAuditTimeRange.ts";
import type { IDenialCounts } from "./IDenialCounts.ts";
import type { IKillSwitchRow } from "./IKillSwitchRow.ts";
import type { IPendingApprovalCounts } from "./IPendingApprovalCounts.ts";
import type { IRequestContext } from "./IRequestContext.ts";
import type { ITenantTransaction } from "./ITenantTransaction.ts";
import type { IUsageCounts } from "./IUsageCounts.ts";

/** Whether the caller may read a part of an overview. */
type IReadCheck = (context: IRequestContext) => Promise<IResult<boolean, RequestError>>;

/** The names of a tenant's resources by id. */
type INamesOf = (
  transaction: ITenantTransaction,
  ids: readonly string[],
) => Promise<ReadonlyMap<string, string>>;

/**
 * What the overview module reads of the other modules: their counts, lists
 * and names, and whether the caller may read them. The Nitro plugin
 * collects it and the application context carries it, so that the
 * overview module imports no other module (07 Code style § 7.8 (4)).
 */
export interface IOverviewReads {
  /** Whether the caller may read kill switches; killSwitches'. */
  readonly canReadKillSwitches: IReadCheck;
  /** Whether the caller may read servers; servers'. */
  readonly canReadServers: IReadCheck;
  /** Whether the caller may manage virtual servers; virtualServers'. */
  readonly canManageVirtualServers: IReadCheck;
  /** Whether the caller may decide re-identifications; reidentifications'. */
  readonly canReidentify: IReadCheck;
  /** The open approval requests, by kind; approvals'. */
  readonly countPendingApprovals: (transaction: ITenantTransaction) => Promise<IPendingApprovalCounts>;
  /** The re-identifications the person may decide, and the oldest; reidentifications'. */
  readonly countDecidableReidentifications: (
    transaction: ITenantTransaction,
    input: { readonly userId: string },
  ) => Promise<{ readonly count: number; readonly oldestCreatedAt: Date | null }>;
  /** The denied calls of a time range; audit's. */
  readonly countDenials: (
    transaction: ITenantTransaction,
    input: IAuditTimeRange & { readonly limit: number },
  ) => Promise<IDenialCounts>;
  /** The calls of a time range; audit's. */
  readonly countUsage: (
    transaction: ITenantTransaction,
    input: IAuditTimeRange & { readonly limit: number },
  ) => Promise<IUsageCounts>;
  /** The kill switches in effect, by scope; killSwitches'. */
  readonly countKillSwitchesInEffect: (
    transaction: ITenantTransaction,
  ) => Promise<Readonly<Record<(typeof KILL_SWITCH_SCOPES)[number], number>>>;
  /** The newest kill switches in effect; killSwitches'. */
  readonly findKillSwitchesInEffect: (
    transaction: ITenantTransaction,
    input: { readonly limit: number },
  ) => Promise<IKillSwitchRow[]>;
  /** The blocked servers, counted, with the most recently changed; servers'. */
  readonly findBlockedServers: (
    transaction: ITenantTransaction,
    input: { readonly limit: number },
  ) => Promise<{
    readonly count: number;
    readonly servers: readonly { readonly id: string; readonly name: string }[];
  }>;
  /** The names of servers; servers'. */
  readonly findServerNames: INamesOf;
  /** The names of tools; servers'. */
  readonly findToolNames: INamesOf;
  /** The names of virtual servers; virtualServers'. */
  readonly findVirtualServerNames: INamesOf;
}
