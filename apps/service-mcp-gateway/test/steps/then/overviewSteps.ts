import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import { requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** An audit record as the overview counts it. */
interface CountedRecord {
  readonly decision: string;
  readonly reason: string;
  readonly serverId: string | null;
  readonly virtualServerId: string;
  readonly toolId: string | null;
  readonly principal: string;
}

/** A group as an overview lists it: its key members and its counts. */
type ListedGroup = Readonly<Record<string, unknown>>;

/** The records of an organization in the range of the last response, read directly from the table. */
async function recordsInRange(world: GatewayWorld, name: string): Promise<CountedRecord[]> {
  const tenantId = requireOrganization(world, name).tenantId;
  const attributes = attributesOf(world);
  return useDatabase(
    world.databaseUrl,
    (sql) => sql<CountedRecord[]>`
      select decision, reason, server_id as "serverId", virtual_server_id as "virtualServerId",
        case when item_type = 'tool' then item_id end as "toolId", principal
      from mcp_gateway.audit_record
      where tenant_id = ${tenantId} and started_at >= ${String(attributes["from"])}
        and started_at < ${String(attributes["to"])}`,
  );
}

/** The attributes of the last response's resource. */
function attributesOf(world: GatewayWorld): Readonly<Record<string, unknown>> {
  const { response } = requireLastExchange(world);
  const document = response.json as { readonly data?: { readonly attributes?: Record<string, unknown> } };
  ok(document.data?.attributes !== undefined, `The response has no resource: ${response.text}`);
  return document.data.attributes;
}

/** The calls and distinct callers of some records, with the denied and observed ones. */
function countOf(records: readonly CountedRecord[]) {
  return {
    calls: records.length,
    people: new Set(records.map((record) => record.principal)).size,
    denied: records.filter((record) => record.decision === "denied").length,
    observed: records.filter((record) => record.decision === "observed").length,
  };
}

/** The records grouped by a key; records without one are left out. */
function groupBy(
  records: readonly CountedRecord[],
  keyOf: (record: CountedRecord) => string | null,
): Map<string, CountedRecord[]> {
  const groups = new Map<string, CountedRecord[]>();
  for (const record of records) {
    const key = keyOf(record);
    if (key !== null) groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  return groups;
}

/**
 * That a listed breakdown agrees with the records: each listed group has
 * the counts of its records, most calls first, and it lists the ten
 * largest groups, or every group when there are fewer.
 */
function assertBreakdown(input: {
  readonly listed: unknown;
  readonly groups: ReadonlyMap<string, readonly CountedRecord[]>;
  readonly keyMember: string;
  readonly members: readonly string[];
  readonly limit: number;
}): void {
  ok(Array.isArray(input.listed), `${input.keyMember} groups are not a list.`);
  const listed = input.listed as readonly ListedGroup[];
  strictEqual(
    listed.length,
    Math.min(input.limit, input.groups.size),
    `The number of ${input.keyMember} groups.`,
  );
  let previous = Number.POSITIVE_INFINITY;
  for (const group of listed) {
    const key = String(group[input.keyMember]);
    const records = input.groups.get(key);
    ok(records !== undefined, `The audit log holds no record of ${key}.`);
    const counted: Record<string, number> = countOf(records);
    for (const member of input.members) strictEqual(group[member], counted[member], `${member} of ${key}.`);
    ok(Number(group["calls"]) <= previous, `${key} is not in order of calls.`);
    previous = Number(group["calls"]);
  }
  const smallestListed = listed.at(-1)?.["calls"];
  for (const [key, records] of input.groups) {
    if (!listed.some((group) => group[input.keyMember] === key))
      ok(records.length <= Number(smallestListed), `${key} has more calls than a listed group.`);
  }
}

Then(
  "the denials overview matches the audit log of {string}",
  async function (this: GatewayWorld, name: string) {
    const attributes = attributesOf(this);
    const denied = (await recordsInRange(this, name)).filter((record) => record.decision === "denied");
    const total = countOf(denied);
    strictEqual(attributes["calls"], total.calls, "calls");
    strictEqual(attributes["people"], total.people, "people");
    strictEqual(attributes["tools"], groupBy(denied, (record) => record.toolId).size, "tools");
    strictEqual(attributes["servers"], groupBy(denied, (record) => record.serverId).size, "servers");
    const reasons = groupBy(denied, (record) => record.reason);
    assertBreakdown({
      listed: attributes["byReason"],
      groups: reasons,
      keyMember: "reason",
      members: ["calls", "people"],
      limit: reasons.size,
    });
    const servers = groupBy(denied, (record) => record.serverId);
    const tools = groupBy(denied, (record) => record.toolId);
    strictEqual(attributes["hasMoreServers"], servers.size > 10, "hasMoreServers");
    strictEqual(attributes["hasMoreTools"], tools.size > 10, "hasMoreTools");
    assertBreakdown({
      listed: attributes["byServer"],
      groups: servers,
      keyMember: "serverId",
      members: ["calls", "people"],
      limit: 10,
    });
    assertBreakdown({
      listed: attributes["byTool"],
      groups: tools,
      keyMember: "toolId",
      members: ["calls", "people"],
      limit: 10,
    });
  },
);

Then(
  "the usage overview matches the audit log of {string}",
  async function (this: GatewayWorld, name: string) {
    const attributes = attributesOf(this);
    const records = await recordsInRange(this, name);
    const { calls, people, denied, observed } = countOf(records);
    deepStrictEqual(
      [attributes["calls"], attributes["people"], attributes["denied"], attributes["observed"]],
      [calls, people, denied, observed],
      "calls, people, denied and observed",
    );
    const servers = groupBy(records, (record) => record.serverId);
    const virtualServers = groupBy(records, (record) => record.virtualServerId);
    strictEqual(attributes["servers"], servers.size, "servers");
    strictEqual(attributes["virtualServers"], virtualServers.size, "virtualServers");
    strictEqual(attributes["hasMoreServers"], servers.size > 10, "hasMoreServers");
    strictEqual(attributes["hasMoreVirtualServers"], virtualServers.size > 10, "hasMoreVirtualServers");
    const members = ["calls", "people", "denied", "observed"];
    assertBreakdown({
      listed: attributes["byServer"],
      groups: servers,
      keyMember: "serverId",
      members,
      limit: 10,
    });
    assertBreakdown({
      listed: attributes["byVirtualServer"],
      groups: virtualServers,
      keyMember: "virtualServerId",
      members,
      limit: 10,
    });
  },
);
