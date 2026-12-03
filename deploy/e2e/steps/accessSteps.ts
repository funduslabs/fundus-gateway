import { ok, strictEqual } from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Given, Then, When } from "@cucumber/cucumber";
import { callApi } from "../support/callApi.ts";
import type { E2eWorld } from "../support/E2eWorld.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { installation } from "../support/installation.ts";
import { sendMcpRequest } from "../support/sendMcpRequest.ts";

/** The `-31003` refusal of a stopped item or caller (`mcpErrorCodes.stopped`). */
const STOPPED = -31003;

/** A resource object of the platform or the gateway. */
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
function callConsole(method: string, path: string, body?: unknown) {
  return callApi({
    method,
    path: `/api/mcp-gateway/v1${path}`,
    jar: installation.get().consoleSession,
    ...(body === undefined ? {} : { body }),
  });
}

/** The id of the tool `exposedName` of the installation's server. */
async function toolIdOf(exposedName: string): Promise<string> {
  const tools = expectStatus<{ data: Resource[] }>(
    await callConsole("GET", `/servers/${installation.get().serverId}/tools`),
    200,
    "The tools of the server",
  ).data;
  const tool = tools.find((candidate) => candidate.attributes["exposedName"] === exposedName);
  if (tool === undefined) throw new Error(`The server lists no tool ${exposedName}.`);
  return tool.id;
}

/** The console's permission check of the owner for a tool. */
async function checkOf(exposedName: string): Promise<Record<string, unknown>> {
  const { ownerId } = installation.get();
  return expectStatus<{ data: Resource }>(
    await callConsole(
      "GET",
      `/tools/${await toolIdOf(exposedName)}/permission-check?subjectType=user&subjectId=${ownerId}`,
    ),
    200,
    "The permission check",
  ).data.attributes;
}

/** Calls a tool at the MCP URL with the client's token. */
async function callTool(world: E2eWorld, client: string, name: string) {
  const token = requireValue(world.clients.get(client)?.accessToken, `The access token of ${client}`);
  return sendMcpRequest(requireValue(world.mcpUrl, "The MCP URL"), "tools/call", token, {
    name,
    arguments: {},
  });
}

Given("the owner created a team with themself as its member", async function (this: E2eWorld) {
  const { consoleSession, ownerId } = installation.get();
  const team = expectStatus<{ data: Resource }>(
    await callApi({
      method: "POST",
      path: "/api/platform/v1/organization/teams",
      jar: consoleSession,
      // A name of its own, so the suite runs again against a bundle kept running.
      body: { data: { type: "teams", attributes: { name: `Support ${randomBytes(3).toString("hex")}` } } },
    }),
    201,
    "Creating the team",
  );
  expectStatus(
    await callApi({
      method: "POST",
      path: `/api/platform/v1/organization/teams/${team.data.id}/relationships/members`,
      jar: consoleSession,
      body: { data: [{ type: "users", id: ownerId }] },
    }),
    204,
    "Adding the owner to the team",
  );
  this.teamId = team.data.id;
});

When(
  "the owner grants the team the tools of the server {string} in the console",
  async function (this: E2eWorld, _server: string) {
    expectStatus(
      await callConsole("POST", "/permissions", {
        data: {
          type: "permissions",
          attributes: {
            access: "tools",
            subject: { type: "team", id: requireValue(this.teamId, "The team"), includeSubteams: false },
          },
          relationships: { server: { data: { type: "servers", id: installation.get().serverId } } },
        },
      }),
      201,
      "Granting the team the tools",
    );
  },
);

Then(
  "the console's check says the person may call the tool {string}",
  async function (this: E2eWorld, exposedName: string) {
    const check = await checkOf(exposedName);
    strictEqual(check["granted"], true);
    strictEqual(check["allowed"], true);
  },
);

Then(
  "{string} calls the tool {string} at the MCP URL",
  async function (this: E2eWorld, client: string, name: string) {
    const response = await callTool(this, client, name);
    const body = expectStatus<{ result?: unknown; error?: unknown }>(response, 200, "tools/call");
    ok(body.result !== undefined, `The call was refused: ${response.text}`);
  },
);

When(
  "the owner stops the person in the console with the reason {string}",
  async function (this: E2eWorld, reason: string) {
    expectStatus(
      await callConsole("POST", "/kill-switches", {
        data: {
          type: "kill-switches",
          attributes: { scope: "person", reason, person: { type: "user", id: installation.get().ownerId } },
        },
      }),
      201,
      "Stopping the person",
    );
  },
);

Then(
  "the console's check says the person is stopped from calling the tool {string}",
  async function (this: E2eWorld, exposedName: string) {
    const check = await checkOf(exposedName);
    strictEqual(check["admitted"], false);
    strictEqual(check["allowed"], false);
  },
);

Then(
  "the MCP URL refuses the call of {string} by {string} as stopped",
  async function (this: E2eWorld, name: string, client: string) {
    const response = await callTool(this, client, name);
    const body = JSON.parse(response.text) as { error?: { code?: number; data?: { reason?: string } } };
    strictEqual(body.error?.code, STOPPED, response.text);
    strictEqual(body.error?.data?.reason, "stopped");
  },
);
