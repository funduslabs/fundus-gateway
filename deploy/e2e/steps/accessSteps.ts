import { ok, strictEqual } from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { After, Given, Then, When } from "@cucumber/cucumber";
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
function callConsole(method: string, path: string, body?: unknown, headers?: Record<string, string>) {
  return callApi({
    method,
    path: `/api/mcp-gateway/v1${path}`,
    jar: installation.get().consoleSession,
    ...(body === undefined ? {} : { body }),
    ...(headers === undefined ? {} : { headers }),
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

/** A JSON-RPC answer of the MCP URL. */
interface JsonRpcAnswer {
  readonly id?: unknown;
  readonly result?: unknown;
  readonly error?: { readonly code?: number; readonly data?: { readonly reason?: string } };
}

/**
 * The answer to the request with id 1 (`sendMcpRequest`'s id): the JSON
 * body, or the message of that id in an event stream, which a tool call may
 * answer with.
 */
function answerOf(response: {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly text: string;
}): JsonRpcAnswer {
  strictEqual(response.status, 200, response.text);
  if (!(response.headers["content-type"] ?? "").startsWith("text/event-stream"))
    return JSON.parse(response.text) as JsonRpcAnswer;
  const messages = response.text
    .split(/\r?\n/u)
    .filter((line) => line.startsWith("data:"))
    .map((line) => JSON.parse(line.slice("data:".length)) as JsonRpcAnswer);
  const answer = messages.find((message) => message.id === 1);
  if (answer === undefined) throw new Error(`The stream holds no answer: ${response.text}`);
  return answer;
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
    const grant = expectStatus<{ data: Resource }>(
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
    this.grantIds = [...(this.grantIds ?? []), grant.data.id];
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
    const answer = answerOf(response);
    ok(answer.result !== undefined && answer.error === undefined, `The call was refused: ${response.text}`);
  },
);

When(
  "the owner stops the person in the console with the reason {string}",
  async function (this: E2eWorld, reason: string) {
    // Set first: a stop stored before a `503` stops the owner too, and teardown lifts it.
    this.stoppedOwner = true;
    const killSwitch = expectStatus<{ data: Resource }>(
      await callConsole("POST", "/kill-switches", {
        data: {
          type: "kill-switches",
          attributes: { scope: "person", reason, person: { type: "user", id: installation.get().ownerId } },
        },
      }),
      201,
      "Stopping the person",
    );
    this.killSwitchId = killSwitch.data.id;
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
    const body = answerOf(response);
    strictEqual(body.error?.code, STOPPED, response.text);
    strictEqual(body.error?.data?.reason, "stopped");
  },
);

// The scenario's grants go again: the suite shares one installation, and later scenarios expect
// the tools to be granted to nobody.
After(async function (this: E2eWorld) {
  for (const id of this.grantIds ?? []) {
    const grant = await callConsole("GET", `/permissions/${id}`);
    expectStatus(grant, 200, "The scenario's grant");
    expectStatus(
      await callConsole("DELETE", `/permissions/${id}`, undefined, {
        "if-match": grant.headers["etag"] ?? "",
      }),
      204,
      "Revoking the scenario's grant",
    );
  }
});

// The scenario stops the installation's owner, whom every other scenario signs in: lift the stop again,
// also one stored before a `503`, whose id the scenario never received.
After(async function (this: E2eWorld) {
  if (this.stoppedOwner !== true) return;
  const ids =
    this.killSwitchId === undefined
      ? expectStatus<{ data: Resource[] }>(
          await callConsole(
            "GET",
            `/kill-switches?filter[person]=${installation.get().ownerId}&filter[status]=active,releasing`,
          ),
          200,
          "The owner's stops",
        ).data.map(({ id }) => id)
      : [this.killSwitchId];
  for (const id of ids)
    expectStatus(
      await callConsole("POST", `/kill-switches/${id}/release`, { meta: { reason: "End of the scenario." } }),
      200,
      "Lifting the stop",
    );
});
