import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { performance } from "node:perf_hooks";
import { createId, createLogger } from "@funduslabs/core";
import {
  createOutboxDispatcher,
  defineOutbox,
  outboxTableSql,
  platformEventTarget,
  type OutboxExecute,
} from "@funduslabs/events-server";
import { createPlatformClient, createProductCredentials, forwardedJwt } from "@funduslabs/platform-sdk";
import { createPlatformJwtVerifier } from "@funduslabs/server";
import postgres from "postgres";
import { manifest } from "./manifest.ts";
import { settings } from "./settings.ts";

/**
 * A minimal stand-in for the gateway's `tools/call` path, behind the
 * platform proxy. What it does per call depends on `x-bench-variant`, so
 * one process serves every variant:
 *
 * - `passthrough`: forwards to the upstream; measures the platform proxy alone.
 * - `authz`: verifies the platform JWT and evaluates the batch of ADR 0001 §3
 *   (`gateway#admitted`, `tool#admit`, `tool#call`) with `POST /authz/evaluations`.
 * - `audit`: `authz` plus one audit row in a tenant transaction, no outbox row.
 * - `outbox`: `authz` plus the audit row and one outbox row (the event) in one transaction.
 * - `adr`: the order of ADR 0002 §8: `authz`, an audit attempt row before
 *   forwarding, then the final state and the outbox row in one transaction.
 *
 * `x-bench-consistency: minimize` evaluates with `minimizeLatency` instead of
 * `full` (ADR 0001 §8). The dispatcher of `@funduslabs/events-server`
 * delivers the outbox to the platform (`POST /events`), which delivers the
 * event to the tenant's webhook receiver. `GET /bench/stats` reports the
 * time of each step per variant.
 */

const ownerUrl = `postgres://gateway_owner:gateway_owner@${settings.postgres.host}:${settings.postgres.port}/gateway`;
const appUrl = `postgres://gateway_app:gateway_app@${settings.postgres.host}:${settings.postgres.port}/gateway`;
const outboxTable = "mcp_gateway.outbox_message";
const poolSize = Number(process.env.BENCH_GATEWAY_POOL ?? 20);

await migrate();

const sql = postgres(appUrl, { max: poolSize, onnotice: () => undefined });
const logger = createLogger({ level: "warn", fields: { service: "bench-gateway" } });
const outbox = defineOutbox({ table: outboxTable, source: "fundus-mcp-gateway", eventTargets: ["platform"] });
const credentials = createProductCredentials({
  platformUrl: settings.platformUrl,
  productSlug: settings.productSlug,
  clientSecret: settings.productSecret,
});
const dispatcherExecute: OutboxExecute = async (statement) =>
  (await sql.begin(async (tx) => {
    await tx`select set_config('app.outbox_dispatcher', 'on', true)`;
    return tx.unsafe(statement.text, [...statement.values]);
  })) as never;
const dispatcher = createOutboxDispatcher({
  outbox,
  execute: dispatcherExecute,
  targets: { events: { platform: platformEventTarget({ platformUrl: settings.platformUrl, credentials }) } },
  logger,
  batchSize: Number(process.env.BENCH_OUTBOX_BATCH ?? 20),
  pollMs: Number(process.env.BENCH_OUTBOX_POLL_MS ?? 100),
});
dispatcher.start();

const verify = createPlatformJwtVerifier({
  issuers: { mode: "single", baseUrl: settings.platformUrl },
  audience: settings.productSlug,
});

type Variant = "passthrough" | "authz" | "audit" | "outbox" | "adr";
const variants = new Set<Variant>(["passthrough", "authz", "audit", "outbox", "adr"]);

/** Step durations in milliseconds, per variant and step. */
const timings = new Map<string, number[]>();
let errors = 0;
/** Ids of the events committed since the last reset, for reconciling delivery (`GET /bench/events`). */
let eventIds: string[] = [];
/** Calls being handled right now; the run waits for zero before it resets. */
let inFlight = 0;
let lastError = "";

function record(variant: string, step: string, ms: number): void {
  const key = `${variant}.${step}`;
  let list = timings.get(key);
  if (list === undefined) timings.set(key, (list = []));
  list.push(ms);
}

async function timed<T>(variant: string, step: string, work: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    record(variant, step, performance.now() - start);
  }
}

function readBody(request: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

/** Runs `work` in a transaction of the tenant (`app.tenant_id`, row-level security). */
function inTenant<T>(tenantId: string, work: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`select set_config('app.tenant_id', ${tenantId}, true)`;
    return work(tx);
  }) as Promise<T>;
}

async function toolsCall(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const variant = (request.headers["x-bench-variant"] ?? "passthrough") as Variant;
  if (!variants.has(variant)) throw new Error(`Unknown variant ${variant}.`);
  const total = performance.now();
  const body = await readBody(request);
  let tenantId = "";
  let principal = "";
  if (variant !== "passthrough") {
    const token = (request.headers.authorization ?? "").replace(/^Bearer /u, "");
    const verified = await timed(variant, "jwtVerify", () => verify(token));
    if (verified.status !== "valid") {
      response.writeHead(401).end();
      return;
    }
    tenantId = verified.claims.tenantId;
    principal = verified.claims.sub;
    const client = createPlatformClient({
      platformUrl: settings.platformUrl,
      transport: forwardedJwt(token),
    });
    const consistency =
      request.headers["x-bench-consistency"] === "minimize"
        ? ({ kind: "minimizeLatency" } as const)
        : ({ kind: "full" } as const);
    const tool = `mcp_gateway/tool:${settings.toolId}`;
    const results = await timed(variant, "authzEvaluate", () =>
      client.authz.evaluate({
        checks: [
          { resource: `mcp_gateway/gateway:${tenantId}`, permission: "admitted" },
          { resource: tool, permission: "admit" },
          { resource: tool, permission: "call" },
        ],
        consistency,
      }),
    );
    if (!results[0] || !results[1]) {
      response.writeHead(403, { "content-type": "application/json" }).end('{"error":"denied"}');
      return;
    }
  }
  const auditId = createId("aud");
  const startedAt = new Date();
  if (variant === "adr") {
    await timed(variant, "auditAttempt", () =>
      inTenant(
        tenantId,
        (tx) => tx`
        insert into mcp_gateway.audit_record (tenant_id, id, virtual_server, tool, principal, status, started_at)
        values (${tenantId}, ${auditId}, ${settings.virtualServer}, ${settings.toolId}, ${principal}, 'attempted', ${startedAt})`,
      ),
    );
  }
  const upstreamStart = performance.now();
  const upstream = await timed(variant, "upstream", async () => {
    const answer = await fetch(`${settings.upstreamUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    return { status: answer.status, body: Buffer.from(await answer.arrayBuffer()) };
  });
  const upstreamMs = Math.round(performance.now() - upstreamStart);
  // Set inside the transaction; recorded only once it committed.
  let pendingEvent: string | undefined;
  if (variant === "audit" || variant === "outbox" || variant === "adr") {
    await timed(variant, "auditCommit", () =>
      inTenant(tenantId, async (tx) => {
        pendingEvent = undefined;
        if (variant === "adr") {
          await tx`
            update mcp_gateway.audit_record
            set status = 'completed', finished_at = now(), upstream_duration_ms = ${upstreamMs}
            where tenant_id = ${tenantId} and id = ${auditId}`;
        } else {
          await tx`
            insert into mcp_gateway.audit_record
              (tenant_id, id, virtual_server, tool, principal, status, started_at, finished_at, upstream_duration_ms)
            values (${tenantId}, ${auditId}, ${settings.virtualServer}, ${settings.toolId}, ${principal},
              'completed', ${startedAt}, now(), ${upstreamMs})`;
        }
        if (variant !== "audit") {
          const event = await outbox.emitEvent(
            { tenantId, execute: (statement) => tx.unsafe(statement.text, [...statement.values]) as never },
            {
              type: settings.eventType,
              actor: { type: "user", id: principal },
              data: { auditRecordId: auditId, virtualServer: settings.virtualServer, tool: settings.toolId },
            },
          );
          pendingEvent = event.id;
        }
      }),
    );
    if (pendingEvent !== undefined) eventIds.push(pendingEvent);
  }
  record(variant, "gatewayTotal", performance.now() - total);
  response.writeHead(upstream.status, {
    "content-type": "application/json",
    "content-length": upstream.body.byteLength,
  });
  response.end(upstream.body);
}

/** `toolsCall`, counted in `inFlight` while it runs. */
async function countedCall(request: IncomingMessage, response: ServerResponse): Promise<void> {
  inFlight += 1;
  try {
    await toolsCall(request, response);
  } finally {
    inFlight -= 1;
  }
}

function percentiles(list: readonly number[]): Record<string, number> {
  const sorted = list.toSorted((a, b) => a - b);
  const at = (q: number): number =>
    Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]! * 100) / 100;
  return { count: sorted.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

async function stats(url: URL, response: ServerResponse): Promise<void> {
  const steps: Record<string, Record<string, number>> = {};
  for (const [key, list] of timings) if (list.length > 0) steps[key] = percentiles(list);
  const outboxRows = await dispatcherExecute<{ status: string; count: number }>({
    text: `select status, count(*)::int as count from ${outboxTable} group by status`,
    values: [],
  });
  const body = JSON.stringify({
    steps,
    errors,
    eventsWritten: eventIds.length,
    inFlight,
    lastError,
    outbox: Object.fromEntries(outboxRows.map((row) => [row.status, row.count])),
  });
  if (url.searchParams.has("reset")) {
    timings.clear();
    errors = 0;
    eventIds = [];
    lastError = "";
  }
  response.writeHead(200, { "content-type": "application/json" }).end(body);
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", settings.gatewayUrl);
  const work =
    request.method === "GET" && url.pathname === "/fundus-manifest.json"
      ? Promise.resolve(
          void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(manifest)),
        )
      : request.method === "GET" && url.pathname === "/bench/events"
        ? Promise.resolve(
            void response
              .writeHead(200, { "content-type": "application/json" })
              .end(JSON.stringify(eventIds)),
          )
        : request.method === "GET" && url.pathname === "/bench/stats"
          ? stats(url, response)
          : request.method === "POST" && url.pathname.startsWith("/mcp/")
            ? countedCall(request, response)
            : Promise.resolve(void response.writeHead(404).end());
  work.catch((error: unknown) => {
    errors += 1;
    lastError = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    if (!response.headersSent) response.writeHead(500, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: lastError }));
  });
});
server.keepAliveTimeout = 65_000;
server.listen(settings.gatewayPort, "127.0.0.1");

/**
 * Creates the gateway's schema as its owner: the audit table and the outbox
 * of `@funduslabs/events-server`, both with forced row-level security on
 * `app.tenant_id`; the dispatcher sees every tenant's messages through
 * `app.outbox_dispatcher`. The application role gets the rows only.
 */
async function migrate(): Promise<void> {
  const owner = postgres(ownerUrl, { max: 1, onnotice: () => undefined });
  const exists = await owner`select 1 from information_schema.schemata where schema_name = 'mcp_gateway'`;
  if (exists.length === 0) {
    await owner.unsafe(`
      create schema mcp_gateway;
      create table mcp_gateway.audit_record (
        tenant_id text not null,
        id text not null,
        virtual_server text not null,
        tool text not null,
        principal text not null,
        status text not null,
        started_at timestamptz not null,
        finished_at timestamptz,
        upstream_duration_ms integer,
        primary key (tenant_id, id)
      );
      alter table mcp_gateway.audit_record enable row level security;
      alter table mcp_gateway.audit_record force row level security;
      create policy tenant_isolation on mcp_gateway.audit_record
        using (tenant_id = current_setting('app.tenant_id', true));
      ${outboxTableSql({ table: outboxTable })};
      alter table ${outboxTable} enable row level security;
      alter table ${outboxTable} force row level security;
      create policy tenant_isolation on ${outboxTable}
        using (tenant_id = current_setting('app.tenant_id', true)
          or current_setting('app.outbox_dispatcher', true) = 'on');
      grant usage on schema mcp_gateway to gateway_app;
      grant select, insert, update, delete on all tables in schema mcp_gateway to gateway_app;
    `);
  }
  await owner.end();
}
