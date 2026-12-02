import { execFile } from "node:child_process";
import { request } from "node:http";
import { promisify } from "node:util";
import type { Sql } from "postgres";
import { deployDir, settings } from "./settings.ts";

const run = promisify(execFile);

/** Runs `docker compose` in `deploy/` with the benchmark's Compose files (`benchmark.sh`). */
export async function compose(...args: string[]): Promise<string> {
  const { stdout } = await run("docker", ["compose", ...args], {
    cwd: deployDir,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

/** The Docker Engine's socket: `DOCKER_HOST` when it is a Unix socket, else the default. */
const dockerSocket = process.env["DOCKER_HOST"]?.startsWith("unix://")
  ? process.env["DOCKER_HOST"].slice("unix://".length)
  : "/var/run/docker.sock";

/** CPU time a container used since it started, in milliseconds (Docker Engine API). */
function cpuMsOf(id: string): Promise<number> {
  return new Promise((resolve, reject) => {
    request(
      { socketPath: dockerSocket, path: `/containers/${id}/stats?stream=false&one-shot=true` },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () => {
          const stats = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
            cpu_stats?: { cpu_usage?: { total_usage?: number } };
          };
          resolve((stats.cpu_stats?.cpu_usage?.total_usage ?? Number.NaN) / 1e6);
        });
      },
    )
      .on("error", reject)
      .end();
  });
}

/**
 * CPU milliseconds by service, summed over its containers, and by gateway
 * instance (`mcp-gateway/<index>`), so the horizontal check shows both at work.
 */
export async function cpuByService(): Promise<Record<string, number>> {
  const lines = (await compose("ps", "--format", "{{.ID}} {{.Service}} {{.Name}}")).trim().split("\n");
  const totals: Record<string, number> = {};
  await Promise.all(
    lines.map(async (line) => {
      const [id = "", service = "", name = ""] = line.split(" ");
      const cpuMs = await cpuMsOf(id);
      totals[service] = (totals[service] ?? 0) + cpuMs;
      if (service === "mcp-gateway") totals[`mcp-gateway/${name.split("-").at(-1)}`] = cpuMs;
    }),
  );
  return totals;
}

/**
 * MCP requests each gateway instance answered between `since` and `until`,
 * from its access log (`mcp-gateway/<index>`): the horizontal check
 * proves both instances served calls.
 */
export async function callsByInstance(since: Date, until: Date): Promise<Record<string, number>> {
  const lines = (await compose("ps", "--format", "{{.ID}} {{.Name}}", "mcp-gateway")).trim().split("\n");
  const counts: Record<string, number> = {};
  await Promise.all(
    lines.map(async (line) => {
      const [id = "", name = ""] = line.split(" ");
      const { stdout, stderr } = await run(
        "docker",
        ["logs", "--since", since.toISOString(), "--until", until.toISOString(), id],
        { maxBuffer: 512 * 1024 * 1024 },
      );
      counts[`mcp-gateway/${name.split("-").at(-1)}`] = `${stdout}\n${stderr}`
        .split("\n")
        .filter((entry) => entry.includes('"operationId":"callMcp"')).length;
    }),
  );
  return counts;
}

/** Statements run by each database role so far (`pg_stat_statements`). */
export async function statementsByRole(database: Sql): Promise<Record<string, number>> {
  const rows = await database<{ role: string; calls: string }[]>`
    select r.rolname as role, sum(s.calls)::text as calls
    from pg_stat_statements s join pg_roles r on r.oid = s.userid
    group by r.rolname`;
  return Object.fromEntries(rows.map(({ role, calls }) => [role, Number(calls)]));
}

/** SpiceDB's cache counters (`*cache*_hits_total`, `*cache*_misses_total`) from its Prometheus endpoint. */
export async function spiceDbCacheCounters(): Promise<Record<string, number>> {
  const text = await (await fetch(settings.spiceDb.metricsUrl)).text();
  const counters: Record<string, number> = {};
  for (const line of text.split("\n")) {
    const match = /^([a-z_]*cache[a-z_]*_(?:hits|misses)_total)(?:\{[^}]*\})? ([0-9.e+-]+)$/u.exec(line);
    if (match?.[1] !== undefined) counters[match[1]] = (counters[match[1]] ?? 0) + Number(match[2]);
  }
  return counters;
}

/** `after - before` for every key of `after`. */
export function deltaOf(
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
): Record<string, number> {
  return Object.fromEntries(Object.entries(after).map(([key, value]) => [key, value - (before[key] ?? 0)]));
}

/** One sample of the queues between a call and its webhook delivery. */
export interface BacklogSample {
  /** Seconds since the window started. */
  readonly second: number;
  /** Events in the gateway's outbox not yet delivered to the platform. */
  readonly gatewayOutbox: number;
  /** Messages in the platform's outbox, which schedules the webhook deliveries of an event. */
  readonly platformOutbox: number;
  /** Tenant webhook deliveries pending or waiting for a retry at the platform. */
  readonly webhookDeliveries: number;
  /** Events the receiver got since its last reset. */
  readonly delivered: number;
}

/** The queues now: the gateway's outbox, the platform's webhook deliveries and the receiver's count. */
export async function backlogOf(database: Sql, second: number): Promise<BacklogSample> {
  const [[outbox], [platformOutbox], [deliveries], stats] = await Promise.all([
    database<{ n: number }[]>`
      select count(*)::int as n from mcp_gateway.outbox_message
      where status = 'pending' and payload->>'kind' = 'event'`,
    database<
      { n: number }[]
    >`select count(*)::int as n from platform.outbox_message where status = 'pending'`,
    database<{ n: number }[]>`
      select count(*)::int as n from platform.webhooks_delivery where status in ('pending', 'failed')`,
    receiverStats(),
  ]);
  return {
    second,
    gatewayOutbox: outbox?.n ?? 0,
    platformOutbox: platformOutbox?.n ?? 0,
    webhookDeliveries: deliveries?.n ?? 0,
    delivered: stats.delivered,
  };
}

/** What the webhook receiver counted since its last reset. */
async function receiverStats(): Promise<{ readonly delivered: number; readonly duplicates: number }> {
  return (await (await fetch(`${settings.receiverUrl}/stats`)).json()) as {
    delivered: number;
    duplicates: number;
  };
}

/** By audit record id: how long after `occurredAt` the event first arrived at the receiver, when (epoch milliseconds), and how often. */
export async function receiverLags(): Promise<
  Readonly<Record<string, { readonly lag: number; readonly at: number; readonly count: number }>>
> {
  return (await (await fetch(`${settings.receiverUrl}/lags`)).json()) as Record<
    string,
    { lag: number; at: number; count: number }
  >;
}

export async function resetReceiver(): Promise<void> {
  await fetch(`${settings.receiverUrl}/reset`, { method: "POST" });
}
