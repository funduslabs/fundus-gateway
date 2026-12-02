import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { callApi } from "../support/callApi.ts";
import type { E2eWorld } from "../support/E2eWorld.ts";
import { environment } from "../support/environment.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { installation } from "../support/installation.ts";

/** How long the gateway's definition check (every two seconds in this bundle) may take to find a change. */
const CHECK_TIMEOUT_MS = 30_000;

/** A resource object of the gateway. */
interface Resource {
  readonly id: string;
  readonly attributes: Record<string, unknown>;
}

/** The value of a step's world, once an earlier step set it. */
function requireValue<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} is not known yet in this scenario.`);
  return value;
}

/** Calls the gateway's API through the platform proxy with the owner's console session, as the console does. */
async function callConsole(method: string, path: string, body?: unknown) {
  return callApi({
    method,
    path: `/api/mcp-gateway/v1${path}`,
    jar: installation.get().consoleSession,
    ...(body === undefined ? {} : { body }),
  });
}

/** Reads a document of the gateway that the console reads. */
async function read<T>(path: string, what: string): Promise<T> {
  return expectStatus<{ data: T }>(await callConsole("GET", path), 200, what).data;
}

/** Retries `check` until it holds or the definition check had time enough to run. */
async function eventually<T>(check: () => Promise<T | undefined>, what: string): Promise<T> {
  const deadline = Date.now() + CHECK_TIMEOUT_MS;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`${what} did not happen within ${CHECK_TIMEOUT_MS} ms.`);
    await delay(500);
  }
}

/** Replaces the tools of the template's stub MCP server (`e2e/stub/serveStub.ts`). */
async function setStubTool(name: string, description: string): Promise<void> {
  const response = await fetch(`${environment.stubControlUrl}/tools`, {
    method: "PUT",
    body: JSON.stringify([{ definition: { name, description, inputSchema: { type: "object" } } }]),
  });
  strictEqual(response.status, 204, "Changing the stub's tools");
}

/** The tool `name` of the scenario's server, as the server page lists it. */
async function toolOf(world: E2eWorld, name: string): Promise<Resource> {
  const serverId = requireValue(world.serverId, "The server");
  const tools = await read<Resource[]>(`/servers/${serverId}/tools`, "The tools of the server");
  const tool = tools.find((candidate) => candidate.attributes["name"] === name);
  if (tool === undefined) throw new Error(`The server lists no tool ${name}.`);
  return tool;
}

Given(
  "the stub of the template lists the tool {string} described as {string}",
  async function (this: E2eWorld, name: string, description: string) {
    await setStubTool(name, description);
  },
);

When(
  "the owner registers a server from the template {string} with the host {string} in the console",
  async function (this: E2eWorld, template: string, host: string) {
    // A prefix of its own, so the suite runs again against a bundle kept running.
    const prefix = `desk-${randomBytes(3).toString("hex")}`;
    const server = expectStatus<{ data: Resource }>(
      await callConsole("POST", "/servers", {
        data: {
          type: "servers",
          attributes: {
            prefix,
            owner: { type: "user", id: installation.get().ownerId },
            template: { id: template, variables: { host } },
          },
        },
      }),
      201,
      "Registering the server from the template",
    );
    strictEqual(server.data.attributes["template"] !== null, true);
    this.serverId = server.data.id;
    this.serverPrefix = prefix;
  },
);

Then("the server is approved with its tool {string}", async function (this: E2eWorld, name: string) {
  const server = await read<Resource>(`/servers/${requireValue(this.serverId, "The server")}`, "The server");
  strictEqual(server.attributes["status"], "approved");
  const tool = await toolOf(this, name);
  strictEqual(tool.attributes["exposedName"], `${requireValue(this.serverPrefix, "The prefix")}__${name}`);
  strictEqual(tool.attributes["status"], "approved");
});

Then("the approval request of the server was approved by its requester", async function (this: E2eWorld) {
  const approvals = await read<Resource[]>(
    `/approvals?filter[subject]=${requireValue(this.serverId, "The server")}`,
    "The approvals of the server",
  );
  strictEqual(approvals.length, 1);
  strictEqual(approvals[0]?.attributes["status"], "approved");
  const decisions = approvals[0]?.attributes["decisions"] as { outcome: string; byRequester: boolean }[];
  deepStrictEqual(
    decisions.map(({ outcome, byRequester }) => ({ outcome, byRequester })),
    [{ outcome: "approved", byRequester: true }],
  );
});

When(
  "the stub of the template describes the tool {string} as {string}",
  async function (this: E2eWorld, name: string, description: string) {
    await setStubTool(name, description);
  },
);

Then(
  "the approvals inbox shows a re-approval of the tool {string} whose description changed from {string} to {string}",
  async function (this: E2eWorld, name: string, previous: string, current: string) {
    const toolId = (await toolOf(this, name)).id;
    const approval = await eventually(async () => {
      const pending = await read<Resource[]>(
        "/approvals?filter[status]=pending&sort=-createdAt",
        "The inbox",
      );
      return pending.find(
        (candidate) => (candidate.attributes["snapshot"] as { tool?: { id: string } }).tool?.id === toolId,
      );
    }, "The re-approval");
    const snapshot = approval.attributes["snapshot"] as {
      change: string;
      changedFields: string[];
      previous: { definition: { description: string } };
      current: { definition: { description: string } };
    };
    strictEqual(snapshot.change, "changed");
    deepStrictEqual(snapshot.changedFields, ["description"]);
    strictEqual(snapshot.previous.definition.description, previous);
    strictEqual(snapshot.current.definition.description, current);
    this.approvalId = approval.id;
  },
);

Then("the tool {string} of the server waits for re-approval", async function (this: E2eWorld, name: string) {
  strictEqual((await toolOf(this, name)).attributes["status"], "changed");
});

When("the owner approves the re-approval from its diff", async function (this: E2eWorld) {
  const approvalId = requireValue(this.approvalId, "The re-approval");
  // The approval page reads the request with its diff, then approves it.
  await read<Resource>(`/approvals/${approvalId}`, "The re-approval");
  const decided = expectStatus<{ data: Resource }>(
    await callConsole("POST", `/approvals/${approvalId}/approve`, { meta: {} }),
    200,
    "Approving the re-approval",
  );
  strictEqual(decided.data.attributes["status"], "approved");
});

Then(
  "the tool {string} of the server is approved and described as {string}",
  async function (this: E2eWorld, name: string, description: string) {
    const tool = await toolOf(this, name);
    strictEqual(tool.attributes["status"], "approved");
    strictEqual(tool.attributes["description"], description);
    // The new definition is the pinned one.
    strictEqual(tool.attributes["approvedDefinitionHash"], tool.attributes["definitionHash"]);
  },
);
