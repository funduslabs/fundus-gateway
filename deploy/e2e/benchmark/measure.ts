import { setTimeout as delay } from "node:timers/promises";
import type { Sql } from "postgres";
import {
  type BacklogSample,
  backlogOf,
  cpuByService,
  deltaOf,
  receiverLags,
  receiverStats,
  resetReceiver,
  spiceDbCacheCounters,
  statementsByRole,
} from "./collectors.ts";
import { type LoadResult, loadTest } from "./loadTest.ts";
import { settings } from "./settings.ts";

/** Whether the events of a scenario's calls reached the platform and the tenant's webhook in time. */
interface DeliveryResult {
  /** Audit records of calls started in the window, and how they ended (`decision/outcome`). */
  readonly audited: number;
  readonly outcomes: Readonly<Record<string, number>>;
  /** Of those, events the platform received (once each, and how many more than once) and the webhook receiver got. */
  readonly atPlatform: number;
  readonly duplicatesAtPlatform: number;
  readonly delivered: number;
  /** Audit records whose event never reached the receiver within the bound. */
  readonly missing: number;
  readonly duplicates: number;
  /** From `occurredAt` to the receiver, for the window's events that arrived. */
  readonly lagMs: {
    readonly p50: number | null;
    readonly p95: number | null;
    readonly p99: number | null;
    readonly max: number | null;
  };
  /** Seconds after the window until the last event arrived, or `null` if not all arrived. */
  readonly completeAfterSeconds: number | null;
}

/** One scenario: a load at a fixed rate and what it cost. */
export interface ScenarioResult {
  readonly name: string;
  readonly method: "tools/list" | "tools/call";
  /** `direct` to the stub (the baseline) or through the platform proxy and the gateway. */
  readonly path: "direct" | "gateway";
  readonly instances: number;
  readonly load: LoadResult;
  /** Calls the servers handled: answered and aborted. */
  readonly calls: number;
  /** CPU milliseconds per call, by Compose service. */
  readonly cpuMsPerCall: Readonly<Record<string, number>>;
  /** SQL statements per call, by database role, on the bundle's cluster and on SpiceDB's. */
  readonly statementsPerCall: Readonly<Record<string, number>>;
  /** SpiceDB's cache counters over the window. */
  readonly spiceDbCache: Readonly<Record<string, number>>;
  /** The queues every second, from the window's start until delivery ended. */
  readonly backlog: readonly BacklogSample[];
  readonly delivery?: DeliveryResult;
  /** Seconds to drain the queues afterwards; `null` when they did not drain within the bound, and what was left then. */
  readonly drainedAfterSeconds: number | null;
  readonly leftOver?: BacklogSample;
}

/** The `q` quantile of sorted values, or `null` without values. */
function quantile(sorted: readonly number[], q: number): number | null {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? null;
}

/** Divides every value by `calls`, rounded to two decimals. */
function perCall(values: Readonly<Record<string, number>>, calls: number): Record<string, number> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value > 0)
      .map(([key, value]) => [key, Math.round((value / Math.max(calls, 1)) * 100) / 100]),
  );
}

/** Samples the queues every second until `signal` aborts. */
async function sampleBacklog(
  database: Sql,
  startedAt: number,
  signal: AbortSignal,
): Promise<BacklogSample[]> {
  const samples: BacklogSample[] = [];
  while (!signal.aborted) {
    samples.push(await backlogOf(database, Math.round((Date.now() - startedAt) / 1000)));
    await delay(1000, undefined, { signal }).catch(() => {});
  }
  return samples;
}

/** The database's clock: audit records carry its time. */
async function databaseNow(database: Sql): Promise<Date> {
  const [row] = await database<{ now: Date }[]>`select clock_timestamp() as now`;
  if (row === undefined) throw new Error("The database answered no time.");
  return row.now;
}

/**
 * Waits for every call of the window to be recorded, then until the
 * receiver got the event of every audit record of the window or the
 * delivery bound passed, and reconciles the ids.
 */
async function awaitDelivery(
  database: Sql,
  window: {
    readonly from: Date;
    readonly to: Date;
    readonly ended: number;
    readonly virtualServerId: string;
  },
): Promise<DeliveryResult> {
  const { from, to, virtualServerId } = window;
  const settle = Date.now() + 15_000;
  while (Date.now() < settle) {
    const [open] = await database<{ n: number }[]>`
      select count(*)::int as n from mcp_gateway.audit_record
      where virtual_server_id = ${virtualServerId} and started_at >= ${from} and started_at <= ${to}
        and state = 'in_flight'`;
    if (open?.n === 0) break;
    await delay(250);
  }
  const records = await database<{ id: string; decision: string; outcome: string | null }[]>`
    select id, decision, outcome from mcp_gateway.audit_record
    where virtual_server_id = ${virtualServerId} and method = 'tools/call'
      and started_at >= ${from} and started_at <= ${to}`;
  const ids = records.map(({ id }) => id);
  const outcomes: Record<string, number> = {};
  for (const { decision, outcome } of records) {
    const key = `${decision}/${outcome ?? "in_flight"}`;
    outcomes[key] = (outcomes[key] ?? 0) + 1;
  }
  // Polls a little past the bound: the arrival times, not the poll, decide whether delivery was in time.
  const deadline = window.ended + settings.deliveryBound * 1000 + 5000;
  let lags = await receiverLags();
  while (!ids.every((id) => id in lags) && Date.now() < deadline) {
    await delay(1000);
    lags = await receiverLags();
  }
  const [platform] = await database<{ distinct: number; all: number }[]>`
    select count(distinct payload->'data'->>'auditRecordId')::int as distinct, count(*)::int as all
    from platform.events_received_event
    where product = 'mcp-gateway' and payload->'data'->>'auditRecordId' = any(${ids})`;
  const arrivals = ids.flatMap((id) => {
    const arrival = lags[id];
    return arrival === undefined ? [] : [arrival];
  });
  const sorted = arrivals.map(({ lag }) => lag).toSorted((a, b) => a - b);
  const lastArrival = Math.max(window.ended, ...arrivals.map(({ at }) => at));
  return {
    audited: ids.length,
    outcomes,
    atPlatform: platform?.distinct ?? 0,
    duplicatesAtPlatform: (platform?.all ?? 0) - (platform?.distinct ?? 0),
    delivered: arrivals.length,
    missing: ids.length - arrivals.length,
    // Read again once the queues drained (`measure`).
    duplicates: 0,
    lagMs: {
      p50: quantile(sorted, 0.5),
      p95: quantile(sorted, 0.95),
      p99: quantile(sorted, 0.99),
      max: quantile(sorted, 1),
    },
    completeAfterSeconds:
      arrivals.length === ids.length ? Math.round((lastArrival - window.ended) / 100) / 10 : null,
  };
}

/**
 * Waits until the gateway's outbox, the platform's outbox and its webhook
 * deliveries are empty, so a scenario does not pay for the previous one.
 * After the delivery bound it gives up and says what was left: nothing is
 * deleted, the next scenario starts with that backlog (its checks compare
 * the queues with their start and reconcile its own ids).
 */
async function drain(database: Sql): Promise<{ seconds: number | null; leftOver?: BacklogSample }> {
  const started = Date.now();
  for (;;) {
    const left = await backlogOf(database, Math.round((Date.now() - started) / 1000));
    if (left.gatewayOutbox + left.platformOutbox + left.webhookDeliveries === 0) {
      return { seconds: left.second };
    }
    if (Date.now() - started > settings.deliveryBound * 1000) return { seconds: null, leftOver: left };
    await delay(1000);
  }
}

/**
 * Runs one scenario: `warmup` seconds of load, then the measured window
 * with CPU, statements, SpiceDB's caches and the queues recorded; for
 * `tools/call` through the gateway also the delivery of every call's event.
 */
export async function measure(input: {
  readonly name: string;
  readonly method: "tools/list" | "tools/call";
  readonly path: "direct" | "gateway";
  readonly instances: number;
  readonly url: string;
  readonly rate: number;
  readonly request: { readonly headers: readonly string[]; readonly body: string };
  readonly database: Sql;
  readonly spiceDbDatabase: Sql;
  /** The virtual server the calls go to: the audit records of the window are its. */
  readonly virtualServerId: string;
}): Promise<ScenarioResult> {
  const { database, spiceDbDatabase } = input;
  const withDelivery = input.method === "tools/call" && input.path === "gateway";
  console.log(`${input.name}: ${input.rate}/s for ${settings.warmup} s warm-up and ${settings.duration} s`);
  if (withDelivery) await resetReceiver();
  await loadTest({ url: input.url, rate: input.rate, seconds: settings.warmup, ...input.request });

  const [cpuBefore, statementsBefore, spiceDbStatementsBefore, cacheBefore, from] = await Promise.all([
    cpuByService(),
    statementsByRole(database),
    statementsByRole(spiceDbDatabase),
    spiceDbCacheCounters(),
    databaseNow(database),
  ]);
  const startedAt = Date.now();
  const sampling = new AbortController();
  const backlog = sampleBacklog(database, startedAt, sampling.signal);
  const load = await loadTest({
    url: input.url,
    rate: input.rate,
    seconds: settings.duration,
    ...input.request,
  });
  const windowEnded = Date.now();
  const [cpuAfter, statementsAfter, spiceDbStatementsAfter, cacheAfter, to] = await Promise.all([
    cpuByService(),
    statementsByRole(database),
    statementsByRole(spiceDbDatabase),
    spiceDbCacheCounters(),
    databaseNow(database),
  ]);
  const awaited = withDelivery
    ? await awaitDelivery(database, { from, to, ended: windowEnded, virtualServerId: input.virtualServerId })
    : undefined;
  sampling.abort();
  const calls = Object.values(load.statuses).reduce((sum, count) => sum + count, 0) + load.aborted;
  const drained = await drain(database);
  // Duplicates once the queues drained: a retried delivery arrives late.
  const delivery =
    awaited === undefined ? undefined : { ...awaited, duplicates: (await receiverStats()).duplicates };
  return {
    name: input.name,
    method: input.method,
    path: input.path,
    instances: input.instances,
    load,
    calls,
    cpuMsPerCall: perCall(deltaOf(cpuBefore, cpuAfter), calls),
    statementsPerCall: {
      ...perCall(deltaOf(statementsBefore, statementsAfter), calls),
      ...Object.fromEntries(
        Object.entries(perCall(deltaOf(spiceDbStatementsBefore, spiceDbStatementsAfter), calls)).map(
          ([role, value]) => [`spicedb-postgres/${role}`, value],
        ),
      ),
    },
    spiceDbCache: deltaOf(cacheBefore, cacheAfter),
    backlog: await backlog,
    ...(delivery === undefined ? {} : { delivery }),
    drainedAfterSeconds: drained.seconds,
    ...(drained.leftOver === undefined ? {} : { leftOver: drained.leftOver }),
  };
}
