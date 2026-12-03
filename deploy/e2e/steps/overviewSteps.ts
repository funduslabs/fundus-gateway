import { ok, strictEqual } from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { After, Given, Then } from "@cucumber/cucumber";
import { callApi } from "../support/callApi.ts";
import type { E2eWorld } from "../support/E2eWorld.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { installation } from "../support/installation.ts";
import { sendRequest } from "../support/sendRequest.ts";
import { environment } from "../support/environment.ts";

/** How long a call may take to reach the overview. */
const COUNT_TIMEOUT_MS = 20_000;

/** A resource object of the gateway. */
interface Resource {
  readonly id: string;
  readonly attributes: Record<string, any>;
}

/** A time range of an answer. */
interface Range {
  readonly from: string;
  readonly to: string;
}

/** Reads the gateway's API through the platform proxy with the owner's console session, as the console does. */
async function read<Body>(path: string, what: string): Promise<Body> {
  return expectStatus<Body>(
    await callApi({ path: `/api/mcp-gateway/v1${path}`, jar: installation.get().consoleSession }),
    200,
    what,
  );
}

/** The answer of an overview card over the last seven days, the console's default period. */
async function overviewOf(card: "denials" | "usage", what: string): Promise<Record<string, any>> {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  const query = new URLSearchParams({ "filter[from]": from.toISOString(), "filter[to]": to.toISOString() });
  return (await read<{ data: Resource }>(`/overview/${card}?${query}`, what)).data.attributes;
}

/** Every item of a list operation, page by page, as the console's lists read them. */
async function readAll(path: string, what: string): Promise<Resource[]> {
  let next: string | null = path;
  const items: Resource[] = [];
  while (next !== null) {
    const page: { data: Resource[]; links: { next: string | null } } = await read(next, what);
    items.push(...page.data);
    next = page.links.next === null ? null : page.links.next.replace(/^.*\/v1/u, "");
  }
  return items;
}

/**
 * How many records the audit explorer lists for the search parameters a
 * card's link sets (`auditLinkOf` of the console: the answer's range and
 * the group's filter), page by page as the explorer reads them.
 */
async function auditRecordsOf(range: Range, filter: Record<string, string>): Promise<Resource[]> {
  const query = new URLSearchParams({
    "filter[from]": range.from,
    "filter[to]": range.to,
    "page[size]": "200",
    ...Object.fromEntries(Object.entries(filter).map(([name, value]) => [`filter[${name}]`, value])),
  });
  let next: string | null = `/audit-records?${query}`;
  const records: Resource[] = [];
  while (next !== null) {
    const page: { data: Resource[]; links: { next: string | null } } = await read(
      next,
      "The filtered audit log",
    );
    records.push(...page.data);
    next = page.links.next === null ? null : page.links.next.replace(/^.*\/v1/u, "");
  }
  return records;
}

/** Retries `check` until it passes: a call reaches the audit log just after it is answered. */
async function eventually(check: () => Promise<void>): Promise<void> {
  const deadline = Date.now() + COUNT_TIMEOUT_MS;
  for (;;) {
    try {
      await check();
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await delay(500);
    }
  }
}

Then(
  "the overview's answer to {string} counts the call under the tool of the server",
  async function (this: E2eWorld, _question: string) {
    const { serverId } = installation.get();
    await eventually(async () => {
      const denials = await overviewOf("denials", "What was blocked?");
      const tool = (denials["byTool"] as Record<string, any>[]).find(
        (group) => group["serverId"] === serverId,
      );
      ok(
        tool !== undefined && tool["calls"] > 0,
        `No blocked call of the server: ${JSON.stringify(denials)}`,
      );
      ok((denials["byServer"] as Record<string, any>[]).some((group) => group["serverId"] === serverId));
      // Names of servers and tools, never of people.
      strictEqual(tool["toolName"], "search");
      ok(!JSON.stringify(denials).includes(installation.get().ownerId), "The answer names the owner.");
      this.blockedToolId = tool["toolId"];
    });
  },
);

Then(
  "the audit log filtered as the tool's link of {string} lists as many blocked calls as the answer counts",
  async function (this: E2eWorld, _question: string) {
    const denials = await overviewOf("denials", "What was blocked?");
    const tool = (denials["byTool"] as Record<string, any>[]).find(
      (group) => group["toolId"] === this.blockedToolId,
    );
    ok(tool !== undefined, `The tool is not counted: ${JSON.stringify(denials)}`);
    const records = await auditRecordsOf(denials as Range, { decision: "denied", tool: tool["toolId"] });
    strictEqual(records.length, tool["calls"]);
    ok(records.every((record) => record.attributes["decision"] === "denied"));
    // The scenario's own call is among them, not only those of earlier scenarios.
    const from = this.auditFrom ?? "";
    ok(
      records.some((record) => String(record.attributes["startedAt"]) >= from),
      `The scenario's call is not listed: ${JSON.stringify(records.map((record) => record.attributes["startedAt"]))}`,
    );
  },
);

Then(
  "the audit log filtered as the virtual server's link of {string} lists as many calls as the answer counts",
  async function (this: E2eWorld, _question: string) {
    const { virtualServerId } = installation.get();
    const usage = await overviewOf("usage", "Which clients access which systems?");
    const group = (usage["byVirtualServer"] as Record<string, any>[]).find(
      (candidate) => candidate["virtualServerId"] === virtualServerId,
    );
    ok(group !== undefined, `The virtual server is not counted: ${JSON.stringify(usage)}`);
    strictEqual(group["virtualServerName"], "Support desk");
    const records = await auditRecordsOf(usage as Range, { virtualServer: virtualServerId });
    strictEqual(records.length, group["calls"]);
    strictEqual(
      records.filter((record) => record.attributes["decision"] === "denied").length,
      group["denied"],
    );
  },
);

/** The installation's server as the gateway answers it, with its entity tag. */
async function currentServer(): Promise<{ readonly observed: boolean; readonly etag: string }> {
  const { consoleSession, serverId } = installation.get();
  const response = await callApi({ path: `/api/mcp-gateway/v1/servers/${serverId}`, jar: consoleSession });
  const { data } = expectStatus<{ data: Resource }>(response, 200, "The server");
  return { observed: data.attributes["observed"] === true, etag: response.headers["etag"] ?? "" };
}

/** Sets observe mode of the installation's server, as the console's switch does. */
async function observe(observed: boolean): Promise<void> {
  const { consoleSession, serverId } = installation.get();
  const response = await sendRequest({
    method: "PATCH",
    url: `${environment.baseUrl}/api/mcp-gateway/v1/servers/${serverId}`,
    headers: {
      accept: "application/vnd.api+json",
      "content-type": "application/vnd.api+json",
      "if-match": (await currentServer()).etag,
    },
    body: JSON.stringify({ data: { type: "servers", id: serverId, attributes: { observed } } }),
    jar: consoleSession,
  });
  expectStatus(response, 200, "Observe mode");
}

Given("the owner turned on observe mode for the server in the console", async function (this: E2eWorld) {
  // Read first: teardown restores it even if the switch committed and its answer was lost.
  this.observedBefore = (await currentServer()).observed;
  await observe(true);
});

// The server's mode before the scenario again, for the next scenarios.
After({ tags: "@observeMode" }, async function (this: E2eWorld) {
  if (this.observedBefore === undefined) return;
  if ((await currentServer()).observed !== this.observedBefore) await observe(this.observedBefore);
});

Then(
  "the audit log filtered as the tool's link of {string} lists as many observed calls as the answer counts",
  async function (this: E2eWorld, _question: string) {
    const { serverId } = installation.get();
    await eventually(async () => {
      // The card reads the would-be denials of the period's range, per tool.
      const to = new Date();
      const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
      const query = new URLSearchParams({
        "filter[from]": from.toISOString(),
        "filter[to]": to.toISOString(),
      });
      const summary = await read<{ data: Resource[]; meta: Range & Record<string, unknown> }>(
        `/would-be-denials?${query}`,
        "What would enforcement block?",
      );
      const group = summary.data.find(
        (candidate) =>
          candidate.attributes["toolName"] === "search" &&
          (candidate as Resource & { relationships: { server: { data: { id: string } } } }).relationships
            .server.data.id === serverId,
      );
      ok(group !== undefined, `No would-be denial of the tool: ${JSON.stringify(summary)}`);
      const { relationships } = group as Resource & {
        relationships: { server: { data: { id: string } }; tool: { data: { id: string } } };
      };
      const records = await auditRecordsOf(summary.meta, {
        decision: "observed",
        tool: relationships.tool.data.id,
      });
      strictEqual(records.length, group.attributes["calls"]);
    });
  },
);

Then(
  "the approvals the overview says wait for the owner are the pending ones of the approvals inbox",
  async function (this: E2eWorld) {
    const pending = (await read<{ data: Resource }>("/overview/pending", "What is waiting for me?")).data
      .attributes;
    ok(pending["approvals"] !== null, "The owner may approve, so the answer holds the approvals.");
    const inbox = await readAll("/approvals?filter[status]=pending&page[size]=200", "The approvals inbox");
    strictEqual(
      pending["approvals"]["servers"]["count"] + pending["approvals"]["tools"]["count"],
      inbox.length,
    );
  },
);

Then(
  "the kill switches and blocked servers the overview counts are those in effect in their lists",
  async function (this: E2eWorld) {
    const stopped = (await read<{ data: Resource }>("/overview/stopped", "Is anything stopped?")).data
      .attributes;
    const inEffect = await readAll(
      "/kill-switches?filter[status]=active,releasing&page[size]=200",
      "The kill switches in effect",
    );
    const { servers, tools, persons } = stopped["killSwitches"];
    strictEqual(servers + tools + persons, inEffect.length);
    // No reason, of a kill switch or a block: it is free text and may name a person.
    ok(!JSON.stringify(stopped).includes("reason"), JSON.stringify(stopped));
    const blocked = await readAll("/servers?filter[status]=blocked&page[size]=200", "The blocked servers");
    strictEqual(stopped["blockedServers"]["count"], blocked.length);
  },
);
