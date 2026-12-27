import { setTimeout as delay } from "node:timers/promises";
import { attempt } from "@fundusstack/platform-sdk/core";
import type { Sql } from "postgres";
import {
  type BacklogSample,
  backlogOf,
  callsByInstance,
  cpuByService,
  deltaOf,
  spiceDbCacheCounters,
  statementsByRole,
} from "./collectors.ts";
import { type LoadResult, loadTest } from "./loadTest.ts";
import { settings } from "./settings.ts";

/**
 * The audit records of a scenario's calls: a call is no event, so it is
 * checked in the audit log, not at the platform or a webhook.
 */
interface AuditResult {
  /** Audit records of calls started in the window, and how they ended (`decision/outcome`). */
  readonly audited: number;
  readonly outcomes: Readonly<Record<string, number>>;
}

/** One scenario: a load at a fixed rate and what it cost. */
export interface ScenarioResult {
  readonly name: string;
  readonly method: "tools/list" | "tools/call";
  /** `direct` to the stub (the baseline) or through the platform's gateway and the MCP gateway. */
  readonly path: "direct" | "gateway";
  readonly instances: number;
  readonly load: LoadResult;
  /** Calls the servers handled: answered and aborted. */
  readonly calls: number;
  /** MCP requests each gateway instance answered in the window (`mcp-gateway/<index>`). */
  readonly callsByInstance: Readonly<Record<string, number>>;
  /** CPU milliseconds per call, by Compose service. */
  readonly cpuMsPerCall: Readonly<Record<string, number>>;
  /** SQL statements per call, by database role, on the bundle's cluster and on SpiceDB's. */
  readonly statementsPerCall: Readonly<Record<string, number>>;
  /** SpiceDB's cache counters over the window. */
  readonly spiceDbCache: Readonly<Record<string, number>>;
  /** The queues every second, from the window's start until its calls were recorded. */
  readonly backlog: readonly BacklogSample[];
  readonly audit?: AuditResult;
  /** Seconds to drain the queues afterwards; `null` when they did not drain within the bound, and what was left then. */
  readonly drainedAfterSeconds: number | null;
  readonly leftOver?: BacklogSample;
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
    // An abort ends the wait early, and with it the sampling.
    await attempt(() => delay(1000, undefined, { signal }));
  }
  return samples;
}

/** The database's clock: audit records carry its time. */
async function databaseNow(database: Sql): Promise<Date> {
  const [row] = await database<{ now: Date }[]>`select clock_timestamp() as now`;
  if (row === undefined) throw new Error("The database answered no time.");
  return row.now;
}

/** Waits for every call of the window to be recorded, then counts its audit records by how they ended. */
async function auditOf(
  database: Sql,
  window: { readonly from: Date; readonly to: Date; readonly virtualServerId: string },
): Promise<AuditResult> {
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
  const records = await database<{ decision: string; outcome: string | null }[]>`
    select decision, outcome from mcp_gateway.audit_record
    where virtual_server_id = ${virtualServerId} and method = 'tools/call'
      and started_at >= ${from} and started_at <= ${to}`;
  const outcomes: Record<string, number> = {};
  for (const { decision, outcome } of records) {
    const key = `${decision}/${outcome ?? "in_flight"}`;
    outcomes[key] = (outcomes[key] ?? 0) + 1;
  }
  return { audited: records.length, outcomes };
}

/**
 * Waits until the gateway's outbox, the platform's outbox and its webhook
 * deliveries are empty, so a scenario does not pay for the previous one.
 * After the drain bound it gives up and says what was left: nothing is
 * deleted, the next scenario starts with that backlog (its checks compare
 * the queues with their start).
 */
async function drain(database: Sql): Promise<{ seconds: number | null; leftOver?: BacklogSample }> {
  const started = Date.now();
  for (;;) {
    const left = await backlogOf(database, Math.round((Date.now() - started) / 1000));
    if (left.gatewayOutbox + left.platformOutbox + left.webhookDeliveries === 0) {
      return { seconds: left.second };
    }
    if (Date.now() - started > settings.drainBound * 1000) return { seconds: null, leftOver: left };
    await delay(1000);
  }
}

/**
 * Runs one scenario: `warmup` seconds of load, then the measured window
 * with CPU, statements, SpiceDB's caches and the queues recorded; for
 * `tools/call` through the gateway also the audit record of every call.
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
  const withAudit = input.method === "tools/call" && input.path === "gateway";
  console.log(`${input.name}: ${input.rate}/s for ${settings.warmup} s warm-up and ${settings.duration} s`);
  await loadTest({ url: input.url, rate: input.rate, seconds: settings.warmup, ...input.request });

  const [cpuBefore, statementsBefore, spiceDbStatementsBefore, cacheBefore, from] = await Promise.all([
    cpuByService(),
    statementsByRole(database),
    statementsByRole(spiceDbDatabase),
    spiceDbCacheCounters(),
    databaseNow(database),
  ]);
  const startedAt = Date.now();
  const windowStart = new Date(startedAt);
  const sampling = new AbortController();
  const backlog = sampleBacklog(database, startedAt, sampling.signal);
  const load = await loadTest({
    url: input.url,
    rate: input.rate,
    seconds: settings.duration,
    ...input.request,
  });
  const windowEnded = Date.now();
  const served = input.path === "gateway" ? await callsByInstance(windowStart, new Date(windowEnded)) : {};
  const [cpuAfter, statementsAfter, spiceDbStatementsAfter, cacheAfter, to] = await Promise.all([
    cpuByService(),
    statementsByRole(database),
    statementsByRole(spiceDbDatabase),
    spiceDbCacheCounters(),
    databaseNow(database),
  ]);
  const audit = withAudit
    ? await auditOf(database, { from, to, virtualServerId: input.virtualServerId })
    : undefined;
  sampling.abort();
  const calls = Object.values(load.statuses).reduce((sum, count) => sum + count, 0) + load.aborted;
  const drained = await drain(database);
  return {
    name: input.name,
    method: input.method,
    path: input.path,
    instances: input.instances,
    load,
    calls,
    callsByInstance: served,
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
    ...(audit === undefined ? {} : { audit }),
    drainedAfterSeconds: drained.seconds,
    ...(drained.leftOver === undefined ? {} : { leftOver: drained.leftOver }),
  };
}
