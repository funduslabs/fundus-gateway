/**
 * @file Measures the overview's aggregates over the audit log (ADR 0031 §6):
 * migrates an empty PostgreSQL database given as `DATABASE_URL` (a
 * superuser), seeds it with `bench/overview-queries/seed.sql`, and runs the repositories of
 * `countDenials` and `countUsage` as an application role under row-level
 * security, five times each, printing their times and the plan of the
 * last run. Run from the service:
 * `DATABASE_URL=postgres://postgres@localhost:5432/postgres pnpm bench:overview`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { countDenials } from "../src/modules/audit/repositories/countDenials.ts";
import { countUsage } from "../src/modules/audit/repositories/countUsage.ts";

const url = process.env["DATABASE_URL"];
if (url === undefined) throw new Error("Set DATABASE_URL to an empty database and its superuser.");
const migrations = join(import.meta.dirname, "../migrations");
const owner = postgres(url, { max: 1, onnotice: () => {} });
for (const file of readdirSync(migrations)
  .filter((name) => name.endsWith(".sql"))
  .toSorted()) {
  for (const statement of readFileSync(join(migrations, file), "utf8").split("--> statement-breakpoint")) {
    if (statement.trim() !== "") await owner.unsafe(statement);
  }
}
let started = performance.now();
await owner.unsafe(
  readFileSync(join(import.meta.dirname, "../../../bench/overview-queries/seed.sql"), "utf8"),
);
console.log(`seeded in ${Math.round((performance.now() - started) / 1000)} s`);
await owner.unsafe(`create role bench login; grant usage on schema mcp_gateway to bench;
  grant select on all tables in schema mcp_gateway to bench`);
await owner.end();

const client = postgres(url.replace("//postgres@", "//bench@"), { max: 1, onnotice: () => {} });
const database = drizzle({ client });
const tenantId = "ten_large";
const now = Date.now();
const day = 24 * 60 * 60 * 1000;
const queries = {
  "denials, 7 days": (transaction: Parameters<typeof countDenials>[0]) =>
    countDenials(transaction, { from: new Date(now - 7 * day), to: new Date(now), limit: 11 }),
  "usage, 7 days": (transaction: Parameters<typeof countUsage>[0]) =>
    countUsage(transaction, { from: new Date(now - 7 * day), to: new Date(now), limit: 11 }),
  "usage, 1 day": (transaction: Parameters<typeof countUsage>[0]) =>
    countUsage(transaction, { from: new Date(now - day), to: new Date(now), limit: 11 }),
};
for (const [name, query] of Object.entries(queries)) {
  const times: number[] = [];
  let calls = 0;
  for (let run = 0; run < 5; run += 1) {
    await database.transaction(async (transaction) => {
      await transaction.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
      await transaction.execute(sql`set local work_mem = '4MB'`);
      started = performance.now();
      const counted = await query({ tenantId, database: transaction } as never);
      times.push(performance.now() - started);
      calls = counted.totals.calls;
    });
  }
  const sorted = times.toSorted((left, right) => left - right);
  console.log(
    `${name}: ${calls} calls, median ${Math.round(sorted[2] ?? 0)} ms, max ${Math.round(sorted[4] ?? 0)} ms`,
  );
}
await client.end();
