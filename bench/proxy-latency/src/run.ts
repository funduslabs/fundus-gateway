import { execFile, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, writeFileSync, openSync } from "node:fs";
import { cpus, loadavg, totalmem, release } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import postgres from "postgres";
import { stringify } from "yaml";
import { bootstrap } from "./bootstrap.ts";
import { settings } from "./settings.ts";

/**
 * Runs the benchmark: starts the stub upstream, the webhook receiver, the
 * gateway stand-in and service-platform (built, from `BENCH_PLATFORM_DIR`)
 * against the containers of `compose.yaml`, sets the installation up, then
 * loads every scenario with oha at a fixed rate and records latency,
 * CPU and memory of each component, SQL statements per call and event
 * delivery. Writes `results/<time>.json` and prints a summary.
 */

const run = promisify(execFile);
const here = resolve(import.meta.dirname, "..");
const platformDir = resolve(process.env.BENCH_PLATFORM_DIR ?? "");
const rates = (process.env.BENCH_RATES ?? "500").split(",").map(Number);
const profile = process.env.BENCH_PROFILE === "1";
const duration = process.env.BENCH_DURATION ?? "60s";
const warmup = process.env.BENCH_WARMUP ?? "10s";
const connections = Number(process.env.BENCH_CONNECTIONS ?? 64);
const only = process.env.BENCH_SCENARIOS?.split(",");
const stamp = new Date().toISOString().replaceAll(":", "-").replace(/\..*/u, "");
const outDir = join(here, "results", stamp);
mkdirSync(outDir, { recursive: true });

interface Scenario {
  readonly name: string;
  readonly description: string;
  readonly direct?: boolean;
  readonly headers?: Readonly<Record<string, string>>;
  readonly events?: boolean;
}

const scenarios: readonly Scenario[] = [
  { name: "direct", description: "client → stub upstream (baseline)", direct: true },
  {
    name: "proxy",
    description: "platform proxy → gateway forwards (no checks)",
    headers: { "x-bench-variant": "passthrough" },
  },
  {
    name: "authz",
    description: "+ JWT verify + evaluations batch of 3, full consistency",
    headers: { "x-bench-variant": "authz" },
  },
  {
    name: "authz-minimize",
    description: "+ JWT verify + evaluations batch of 3, minimizeLatency",
    headers: { "x-bench-variant": "authz", "x-bench-consistency": "minimize" },
  },
  {
    name: "audit",
    description: "authz + audit row in a tenant transaction, no outbox",
    headers: { "x-bench-variant": "audit" },
  },
  {
    name: "outbox",
    description: "authz + audit row + outbox row in one transaction; events delivered",
    headers: { "x-bench-variant": "outbox" },
    events: true,
  },
  {
    name: "adr",
    description: "ADR 0002 order: authz, audit attempt, forward, final state + outbox; events delivered",
    headers: { "x-bench-variant": "adr" },
    events: true,
  },
].filter((scenario) => only === undefined || only.includes(scenario.name));

const children: { name: string; child: ChildProcess }[] = [];

function start(
  name: string,
  command: string,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): ChildProcess {
  const log = openSync(join(outDir, `${name}.log`), "a");
  const child = spawn(command, args, {
    cwd: options.cwd ?? here,
    env: { ...process.env, ...options.env },
    stdio: ["ignore", log, log],
  });
  children.push({ name, child });
  return child;
}

function stopAll(): void {
  for (const { child } of children) child.kill("SIGTERM");
}
process.on("exit", stopAll);
process.on("SIGINT", () => process.exit(130));

async function waitFor(url: string, what: string, timeoutMs = 120_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await sleep(250);
  }
  throw new Error(`${what} did not become ready at ${url}.`);
}

/** A key ring with one fixed benchmark key. */
function keyRing(byte: number): { active: string; keys: Record<string, string> } {
  return { active: "k1", keys: { k1: Buffer.alloc(32, byte).toString("base64") } };
}

/** The platform database as `role` (password = name, see `postgres-init.sql`). */
function pg(role: string): string {
  return `postgres://${role}:${role}@${settings.postgres.host}:${settings.postgres.port}/platform`;
}

function platformConfig(): unknown {
  return {
    platform: {
      logLevel: "warn",
      tenancy: { mode: "single" },
      baseUrl: settings.platformUrl,
      database: { url: pg("platform_app"), ownerUrl: pg("platform_owner") },
      spiceDb: settings.spiceDb,
      http: { validateResponses: false },
      operators: [settings.operatorEmail],
      mail: {
        from: "Bench <no-reply@bench.test>",
        smtp: { host: "127.0.0.1", port: settings.mailpit.smtpPort },
      },
      mfa: { issuer: "Bench", encryptionKeys: keyRing(7) },
      valkey: { url: settings.valkeyUrl },
      webhooks: { encryptionKeys: keyRing(9), allowHttp: true, allowedPrivateAddresses: ["127.0.0.1"] },
      signingKeys: { encryptionKeys: keyRing(11) },
      products: [
        {
          slug: settings.productSlug,
          origin: settings.gatewayUrl,
          secret: settings.productSecret,
          plans: [{ id: "standard", name: "Standard" }],
          rateLimits: { perTenant: 10_000_000, perCredential: 10_000_000 },
        },
      ],
      rateLimits: { requestsPerClient: 10_000_000 },
    },
  };
}

/** CPU seconds and resident memory of a process, from `ps`. */
async function processUsage(pid: number): Promise<{ cpuSeconds: number; rssMb: number }> {
  const { stdout } = await run("ps", ["-o", "time=,rss=", "-p", String(pid)]);
  const [time, rss] = stdout.trim().split(/\s+/u);
  const parts = time!.split(":").map(Number);
  const cpuSeconds = parts.reduce((sum, part) => sum * 60 + part, 0);
  return { cpuSeconds, rssMb: Math.round(Number(rss) / 1024) };
}

interface Usage {
  /** Length of the window the CPU figures cover, from just before the load started to just after it ended. */
  readonly windowSeconds: number;
  /** CPU seconds of each process over the window. */
  readonly cpuSeconds: Record<string, number>;
  readonly cpuPercent: Record<string, number>;
  readonly maxRssMb: Record<string, number>;
  readonly containers: Record<string, { meanCpuPercent: number; maxMemMb: number }>;
}

/**
 * Starts `work` and samples while it runs: CPU time of each process from
 * just before the load starts to just after it ends (read before waiting
 * for the sampler, so its last round is not counted), peak RSS, and
 * `docker stats` of the containers (instantaneous, so the least exact).
 * `atEnd` reads the servers' counters at the same moment as the CPU
 * times, so CPU, completions and SQL statements cover the same window.
 */
async function sampled<T, E>(
  work: () => Promise<T>,
  atEnd: () => Promise<E>,
): Promise<{ result: T; end: E; usage: Usage }> {
  const pids = children
    .filter(({ child }) => child.pid !== undefined)
    .map(({ name, child }) => ({ name, pid: child.pid! }));
  const before = new Map<string, number>();
  for (const { name, pid } of pids) before.set(name, (await processUsage(pid)).cpuSeconds);
  const startedAt = Date.now();
  const running = work();
  const maxRssMb: Record<string, number> = {};
  const docker: Record<string, { cpu: number[]; mem: number[] }> = {};
  const state = { done: false };
  const sampler = (async () => {
    while (!state.done) {
      for (const { name, pid } of pids) {
        const { rssMb } = await processUsage(pid);
        maxRssMb[name] = Math.max(maxRssMb[name] ?? 0, rssMb);
      }
      const { stdout } = await run("docker", [
        "stats",
        "--no-stream",
        "--format",
        "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}",
      ]);
      for (const line of stdout.trim().split("\n")) {
        const [name, cpu, mem] = line.split("\t");
        if (name === undefined || !name.startsWith("fundus-proxy-bench")) continue;
        const short = name.replace(/^fundus-proxy-bench-/u, "").replace(/-1$/u, "");
        const entry = (docker[short] ??= { cpu: [], mem: [] });
        entry.cpu.push(Number.parseFloat(cpu!));
        const used = mem!.split("/")[0]!.trim();
        const value = Number.parseFloat(used);
        entry.mem.push(used.endsWith("GiB") ? value * 1024 : used.endsWith("KiB") ? value / 1024 : value);
      }
    }
  })();
  const result = await running;
  state.done = true;
  const [after, end] = await Promise.all([
    Promise.all(pids.map(async ({ name, pid }) => ({ name, usage: await processUsage(pid) }))),
    atEnd(),
  ]);
  const seconds = (Date.now() - startedAt) / 1000;
  await sampler;
  const cpuSeconds: Record<string, number> = {};
  const cpuPercent: Record<string, number> = {};
  for (const { name, usage } of after) {
    cpuSeconds[name] = Math.round((usage.cpuSeconds - before.get(name)!) * 100) / 100;
    cpuPercent[name] = Math.round((cpuSeconds[name]! / seconds) * 1000) / 10;
  }
  const containers: Usage["containers"] = {};
  for (const [name, { cpu, mem }] of Object.entries(docker)) {
    containers[name] = {
      meanCpuPercent: Math.round((cpu.reduce((a, b) => a + b, 0) / Math.max(1, cpu.length)) * 10) / 10,
      maxMemMb: Math.round(Math.max(...mem)),
    };
  }
  return {
    result,
    end,
    usage: { windowSeconds: Math.round(seconds * 10) / 10, cpuSeconds, cpuPercent, maxRssMb, containers },
  };
}

interface OhaResult {
  readonly requests: number;
  readonly successRate: number;
  readonly rps: number;
  readonly latencyMs: Record<string, number>;
  readonly statusCodes: Record<string, number>;
  readonly errors: Record<string, number>;
}

async function oha(scenario: Scenario, token: string, length: string, rate: number): Promise<OhaResult> {
  const url =
    scenario.direct === true
      ? `${settings.upstreamUrl}/mcp`
      : `${settings.platformUrl}/api/${settings.productSlug}/mcp/${settings.virtualServer}`;
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "bench_tool", arguments: { q: "x" } },
  });
  const args = [
    "--no-tui",
    "--output-format",
    "json",
    "-z",
    length,
    "-q",
    String(rate),
    "-c",
    String(connections),
    "--latency-correction",
    "-m",
    "POST",
    "-d",
    body,
    "-H",
    "content-type: application/json",
    "-H",
    "accept: application/json, text/event-stream",
  ];
  if (scenario.direct !== true) args.push("-H", `authorization: Bearer ${token}`);
  for (const [name, value] of Object.entries(scenario.headers ?? {})) args.push("-H", `${name}: ${value}`);
  args.push(url);
  const { stdout } = await run("oha", args, { maxBuffer: 64 * 1024 * 1024 });
  const json = JSON.parse(stdout) as {
    summary: { successRate: number; requestsPerSec: number };
    latencyPercentiles: Record<string, number>;
    statusCodeDistribution: Record<string, number>;
    errorDistribution: Record<string, number>;
  };
  const latencyMs: Record<string, number> = {};
  for (const [key, value] of Object.entries(json.latencyPercentiles))
    latencyMs[key] = Math.round(value * 100_000) / 100;
  const requests = Object.values(json.statusCodeDistribution).reduce((a, b) => a + b, 0);
  return {
    requests,
    successRate: json.summary.successRate,
    rps: Math.round(json.summary.requestsPerSec),
    latencyMs,
    statusCodes: json.statusCodeDistribution,
    errors: json.errorDistribution,
  };
}

const superuser = postgres(
  `postgres://postgres:postgres@${settings.postgres.host}:${settings.postgres.port}/platform`,
  { max: 1, onnotice: () => undefined },
);
/** SpiceDB's own PostgreSQL when `BENCH_SPICEDB_HOST=spicedb-postgres` (host port 47433), else none. */
const spiceDbOwnCluster =
  process.env.BENCH_SPICEDB_HOST === "spicedb-postgres"
    ? postgres(`postgres://spicedb:spicedb@${settings.postgres.host}:47433/spicedb`, {
        max: 1,
        onnotice: () => undefined,
      })
    : undefined;
const gatewaySuperuser = postgres(
  `postgres://postgres:postgres@${settings.postgres.host}:${settings.postgres.port}/gateway`,
  { max: 1, onnotice: () => undefined },
);

/** Clears `pg_stat_statements` on every cluster of the run. */
async function resetStatements(): Promise<void> {
  await superuser`select pg_stat_statements_reset()`;
  if (spiceDbOwnCluster !== undefined) await spiceDbOwnCluster`select pg_stat_statements_reset()`;
}

/** Statement counts of SpiceDB's own cluster, as rows like those of the shared one. */
async function ownClusterStatements(): Promise<
  { database: string; calls: number; total_ms: number; mean_ms: number; query: string }[]
> {
  if (spiceDbOwnCluster === undefined) return [];
  const rows = await spiceDbOwnCluster`
    select 'spicedb' as database, s.calls::int as calls, round(s.total_exec_time::numeric, 1)::float as total_ms,
      round(s.mean_exec_time::numeric, 3)::float as mean_ms, left(regexp_replace(s.query, '\\s+', ' ', 'g'), 160) as query
    from pg_stat_statements s join pg_database d on d.oid = s.dbid
    where d.datname = 'spicedb'`;
  return rows as never;
}

async function topStatements(requests: number): Promise<unknown[]> {
  const shared = await superuser`
    select d.datname as database, s.calls::int as calls, round(s.total_exec_time::numeric, 1)::float as total_ms,
      round(s.mean_exec_time::numeric, 3)::float as mean_ms, left(regexp_replace(s.query, '\\s+', ' ', 'g'), 160) as query
    from pg_stat_statements s join pg_database d on d.oid = s.dbid
    where d.datname in ('platform', 'gateway', 'spicedb')
    order by s.total_exec_time desc limit 15`;
  const rows = [...shared, ...(await ownClusterStatements())]
    .toSorted((a, b) => b.total_ms - a.total_ms)
    .slice(0, 15);
  return rows.map((row) => ({
    ...row,
    perRequest: requests === 0 ? 0 : Math.round((row.calls / requests) * 100) / 100,
  }));
}

async function statementsPerRequest(requests: number): Promise<Record<string, number>> {
  const rows = await superuser`
    select d.datname as database, sum(s.calls)::int as calls
    from pg_stat_statements s join pg_database d on d.oid = s.dbid
    where d.datname in ('platform', 'gateway', 'spicedb') group by d.datname`;
  const own = await ownClusterStatements();
  if (own.length > 0)
    rows.push({ database: "spicedb", calls: own.reduce((sum, row) => sum + row.calls, 0) } as never);
  return Object.fromEntries(
    rows.map((row) => [row.database, requests === 0 ? 0 : Math.round((row.calls / requests) * 100) / 100]),
  );
}

async function getJson(url: string): Promise<any> {
  return (await fetch(url)).json();
}

async function machine(): Promise<Record<string, unknown>> {
  const docker = await run("docker", [
    "info",
    "--format",
    "{{.NCPU}} CPUs, {{.MemTotal}} bytes, {{.ServerVersion}}",
  ])
    .then((r) => r.stdout.trim())
    .catch(() => "unknown");
  const processes = await run("sh", ["-c", "ps -A | wc -l"]).then((r) => Number(r.stdout.trim()));
  return {
    cpu: cpus()[0]?.model,
    logicalCpus: cpus().length,
    memoryGb: Math.round(totalmem() / 1024 ** 3),
    os: `darwin ${release()}`,
    node: process.version,
    docker,
    processes,
    loadAverage: loadavg().map((value) => Math.round(value * 10) / 10),
  };
}

// --- start everything -------------------------------------------------------

writeFileSync(join(outDir, "fundus.config.yaml"), stringify(platformConfig()));
start("upstream", process.execPath, ["src/upstream.ts"]);
start("receiver", process.execPath, ["src/receiver.ts"]);
start("gateway", process.execPath, ["src/gateway.ts"]);
const profileArgs = profile ? ["--cpu-prof", "--cpu-prof-dir", join(outDir, "profiles")] : [];
start("platform", process.execPath, [...profileArgs, join(platformDir, ".output/server/index.mjs")], {
  cwd: platformDir,
  env: {
    PORT: String(settings.platformPort),
    HOST: "127.0.0.1",
    NODE_ENV: "production",
    FUNDUS_CONFIG: join(outDir, "fundus.config.yaml"),
  },
});
await waitFor(`${settings.gatewayUrl}/fundus-manifest.json`, "gateway");
await waitFor(`${settings.platformUrl}/health/ready`, "platform");
console.log("platform ready; bootstrapping");
const installation = await bootstrap();
console.log(`tenant ${installation.tenantId}, owner ${installation.ownerId}`);

// `minimizeLatency` reads a revision up to SpiceDB's quantization window
// (5 s by default) old, so it still denies right after the grant.
await sleep(6_000);

// Every variant must answer 200 once before it is measured.
for (const scenario of scenarios) {
  const check = await oha(scenario, installation.token, "1s", 20);
  if ((check.statusCodes["200"] ?? 0) === 0)
    throw new Error(`${scenario.name} does not answer 200: ${JSON.stringify(check)}`);
}

const results: Record<string, unknown>[] = [];
const environment = await machine();
for (const rate of rates)
  for (const scenario of scenarios) {
    console.log(`warming up ${scenario.name} at ${rate}/s`);
    await oha(scenario, installation.token, warmup, rate);
    await waitForQuiet(60_000);
    await getJson(`${settings.gatewayUrl}/bench/stats?reset`);
    await getJson(`${settings.receiverUrl}/stats?reset`);
    await resetStatements();
    const loadBefore = loadavg().map((value) => Math.round(value * 10) / 10);
    console.log(`measuring ${scenario.name} (${duration} at ${rate}/s, load ${loadBefore.join(" ")})`);
    const { result, end, usage } = await sampled(
      () => oha(scenario, installation.token, duration, rate),
      async () => {
        const [gatewayStats, statementsRaw, callsByDatabase] = await Promise.all([
          getJson(`${settings.gatewayUrl}/bench/stats`),
          topStatements(1),
          statementsPerRequest(1),
        ]);
        return { gatewayStats, statementsRaw, callsByDatabase };
      },
    );
    const loadAfter = loadavg().map((value) => Math.round(value * 10) / 10);
    const gateway = end.gatewayStats;
    // Calls the servers finished in the window: the stand-in's completions
    // (aborted client requests included, they still did the work), or the
    // 2xx answers for `direct`. CPU and SQL per call divide by this count.
    const served = Object.entries(result.statusCodes)
      .filter(([code]) => code.startsWith("2"))
      .reduce((sum, [, count]) => sum + count, 0);
    const completed: number | undefined = Object.entries(gateway.steps ?? {}).find(([key]) =>
      key.endsWith(".gatewayTotal"),
    )?.[1]?.count as number | undefined;
    const calls = scenario.direct === true ? served : (completed ?? served);
    const aborted = Object.values(result.errors).reduce((sum, count) => sum + count, 0);
    const perCall = (count: number): number => (calls === 0 ? 0 : Math.round((count / calls) * 100) / 100);
    const statements = (end.statementsRaw as { calls: number }[]).map((row) => ({
      ...row,
      perRequest: perCall(row.calls),
    }));
    const perRequest = Object.fromEntries(
      Object.entries(end.callsByDatabase).map(([database, count]) => [database, perCall(count)]),
    );
    const cpuMsPerCall = Object.fromEntries(
      Object.entries(usage.cpuSeconds).map(([name, value]) => [
        name,
        Math.round((value * 1000 * 100) / calls) / 100,
      ]),
    );
    let delivery: unknown = undefined;
    if (scenario.events === true) {
      const drainStart = Date.now();
      const quiet = await waitForQuiet(Number(process.env.BENCH_DRAIN_MS ?? 180_000));
      await sleep(2_000);
      const written = (await getJson(`${settings.gatewayUrl}/bench/events`)) as string[];
      const received = new Set((await getJson(`${settings.receiverUrl}/ids`)) as string[]);
      const committed = new Set(written);
      delivery = {
        eventsWritten: written.length,
        missing: written.filter((id) => !received.has(id)).length,
        unexpected: [...received].filter((id) => !committed.has(id)).length,
        ...(await getJson(`${settings.receiverUrl}/stats`)),
        drainAfterLoadMs: Date.now() - drainStart,
        ...quiet,
        outboxAtEnd: gateway.outbox,
      };
    } else await waitForQuiet(60_000);
    const entry = {
      scenario: scenario.name,
      rate,
      description: scenario.description,
      loadBefore,
      loadAfter,
      ...result,
      served,
      completed,
      aborted,
      calls,
      cpuMsPerCall,
      usage,
      sqlPerRequest: perRequest,
      statements,
      gatewaySteps: gateway.steps,
      gatewayErrors: gateway.errors,
      gatewayLastError: gateway.lastError,
      delivery,
    };
    results.push(entry);
    console.log(
      `  p50 ${result.latencyMs.p50} p95 ${result.latencyMs.p95} p99 ${result.latencyMs.p99} ms, ${result.rps}/s, ok ${result.successRate}`,
    );
  }

/** Messages and deliveries still to do: the gateway's outbox, the platform's outbox and its webhook deliveries. */
async function backlog(): Promise<{
  gatewayOutbox: number;
  platformOutbox: number;
  webhookDeliveries: number;
}> {
  const [gateway] =
    await gatewaySuperuser`select count(*)::int as n from mcp_gateway.outbox_message where status = 'pending'`;
  const [platform] =
    await superuser`select count(*)::int as n from platform.outbox_message where status = 'pending'`;
  // `failed` deliveries are retried; only `succeeded` and `dead` are done.
  const [deliveries] =
    await superuser`select count(*)::int as n from platform.webhooks_delivery where status in ('pending', 'failed')`;
  return { gatewayOutbox: gateway!.n, platformOutbox: platform!.n, webhookDeliveries: deliveries!.n };
}

/**
 * Waits until the gateway handles no call and every queue is empty, so a scenario does not pay for the
 * previous one. After `timeoutMs` the rest is deleted, and the result says
 * how much was left.
 */
async function waitForQuiet(timeoutMs: number): Promise<{ drained: boolean; purged?: unknown }> {
  const deadline = Date.now() + timeoutMs;
  // Calls still being handled can commit events after the queues looked empty.
  while (Date.now() < deadline && (await getJson(`${settings.gatewayUrl}/bench/stats`)).inFlight > 0) {
    await sleep(100);
  }
  while (Date.now() < deadline) {
    const left = await backlog();
    if (left.gatewayOutbox + left.platformOutbox + left.webhookDeliveries === 0) return { drained: true };
    await sleep(500);
  }
  const purged = await backlog();
  // Twice, with a pause: a delivery already under way can still queue the next step.
  for (let round = 0; round < 2; round += 1) {
    await gatewaySuperuser`delete from mcp_gateway.outbox_message where status = 'pending'`;
    await superuser`delete from platform.outbox_message where status = 'pending'`;
    await superuser`delete from platform.webhooks_delivery where status in ('pending', 'failed')`;
    await sleep(3_000);
  }
  return { drained: false, purged };
}

const summary = results.map((entry) => {
  const direct = results.find((other) => other.scenario === "direct" && other.rate === entry.rate) as
    | { latencyMs: Record<string, number> }
    | undefined;
  const latency = (entry as { latencyMs: Record<string, number> }).latencyMs;
  const added = (key: string): number | null =>
    direct === undefined ? null : Math.round((latency[key]! - direct.latencyMs[key]!) * 100) / 100;
  return {
    scenario: entry.scenario,
    rate: entry.rate,
    p50: latency.p50,
    p95: latency.p95,
    p99: latency.p99,
    addedP50: added("p50"),
    addedP95: added("p95"),
    addedP99: added("p99"),
    rps: entry.rps,
    successRate: entry.successRate,
  };
});
const report = {
  startedAt: stamp,
  spiceDbDatastore: process.env.BENCH_SPICEDB_HOST ?? "postgres (shared)",
  rates,
  duration,
  connections,
  machine: environment,
  machineAtEnd: await machine(),
  summary,
  results,
};
writeFileSync(join(outDir, "results.json"), `${JSON.stringify(report, null, 2)}\n`);
console.table(summary);
console.log(`results in ${outDir}`);
await superuser.end();
await gatewaySuperuser.end();
await spiceDbOwnCluster?.end();
process.exit(0);
