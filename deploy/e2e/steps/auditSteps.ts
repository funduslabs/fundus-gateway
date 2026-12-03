import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { callApi } from "../support/callApi.ts";
import { CookieJar } from "../support/CookieJar.ts";
import type { E2eWorld } from "../support/E2eWorld.ts";
import { environment } from "../support/environment.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { installation } from "../support/installation.ts";
import { readMail, skipMails } from "../support/mailpit.ts";
import { sendMcpRequest } from "../support/sendMcpRequest.ts";
import { sendRequest } from "../support/sendRequest.ts";

/** How long a call may take to reach its final audit record. */
const RECORD_TIMEOUT_MS = 20_000;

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

/** Calls the gateway's API through the platform proxy with a console session, as the console does. */
function callConsole(jar: CookieJar, method: string, path: string, body?: unknown) {
  return callApi({
    method,
    path: `/api/mcp-gateway/v1${path}`,
    jar,
    ...(body === undefined ? {} : { body }),
  });
}

/** The filter of the scenario's denials: from the call on, denied, of the installation's server. */
function denialsQuery(world: E2eWorld): string {
  return new URLSearchParams({
    "filter[from]": requireValue(world.auditFrom, "The time of the call"),
    "filter[decision]": "denied",
    "filter[server]": installation.get().serverId,
  }).toString();
}

When(
  "{string} calls the tool {string}, which nobody granted",
  async function (this: E2eWorld, client: string, name: string) {
    // The records of this scenario start now; the list filters from here.
    this.auditFrom = new Date(Date.now() - 1000).toISOString();
    const token = requireValue(this.clients.get(client)?.accessToken, `The access token of ${client}`);
    const response = await sendMcpRequest(requireValue(this.mcpUrl, "The MCP URL"), "tools/call", token, {
      name,
      arguments: {},
    });
    ok(response.text.includes('"error"'), `The call was not refused: ${response.status} ${response.text}`);
  },
);

Then(
  "the audit log filtered for denials lists the call by its pseudonym with why it was blocked",
  async function (this: E2eWorld) {
    const { consoleSession } = installation.get();
    const deadline = Date.now() + RECORD_TIMEOUT_MS;
    let records: Resource[] = [];
    while (records.length === 0) {
      records = expectStatus<{ data: Resource[] }>(
        await callConsole(consoleSession, "GET", `/audit-records?${denialsQuery(this)}`),
        200,
        "The denials of the audit log",
      ).data.filter((record) => record.attributes["finishedAt"] !== null);
      if (records.length > 0) break;
      if (Date.now() > deadline) throw new Error("No denied call reached the audit log.");
      await delay(500);
    }
    const record = records[0]!;
    strictEqual(record.attributes["decision"], "denied");
    strictEqual(record.attributes["principalType"], "user");
    const principal = String(record.attributes["principal"]);
    ok(principal.startsWith("psn_"), `The caller is named by pseudonym, not ${principal}.`);
    ok(!JSON.stringify(record).includes(installation.get().ownerId), "The record names the owner's user id.");
    const detail = expectStatus<{ data: Resource }>(
      await callConsole(consoleSession, "GET", `/audit-records/${record.id}`),
      200,
      "The call's explanation",
    ).data;
    const explanation = detail.attributes["explanation"] as { rule: string; nextStep: string | null };
    ok(explanation.rule !== "granted" && explanation.nextStep !== null, JSON.stringify(explanation));
    this.auditRecordId = record.id;
    this.pseudonym = principal;
  },
);

When("the owner exports the denials as OCSF in the console", async function (this: E2eWorld) {
  const response = await sendRequest({
    url: `${environment.baseUrl}/api/mcp-gateway/v1/audit-records/export?format=ocsf&${denialsQuery(this)}`,
    headers: { accept: "application/x-ndjson" },
    jar: installation.get().consoleSession,
  });
  strictEqual(response.status, 200, response.text.slice(0, 2000));
  this.exported = response.text;
});

Then(
  "the export holds the call as a denied API Activity event of OCSF {word}",
  function (this: E2eWorld, version: string) {
    const lines = requireValue(this.exported, "The export")
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => JSON.parse(line) as Record<string, any>);
    const event = lines.find((line) => line["api"]?.["request"]?.["uid"] === this.auditRecordId);
    ok(event !== undefined, `The export does not hold ${this.auditRecordId}.`);
    deepStrictEqual(
      [event["class_uid"], event["action"], event["disposition"], event["metadata"]["version"]],
      [6003, "Denied", "Blocked", version],
    );
    strictEqual(event["actor"]["user"]["uid"], this.pseudonym);
  },
);

Given(
  "the owner invited a second person with a role that may read the audit log and re-identify",
  async function (this: E2eWorld) {
    const { consoleSession } = installation.get();
    // Names of their own, so the suite runs again against a bundle kept running.
    const suffix = randomBytes(3).toString("hex");
    const role = expectStatus<{ data: Resource }>(
      await callApi({
        method: "POST",
        path: "/api/platform/v1/organization/roles",
        jar: consoleSession,
        body: {
          data: {
            type: "roles",
            attributes: { name: `Data protection ${suffix}` },
            relationships: {
              permissions: {
                // `use` lets the platform proxy forward to the gateway at all.
                data: [
                  { type: "permissions", id: "mcp_gateway.use" },
                  { type: "permissions", id: "mcp_gateway.read_audit" },
                  { type: "permissions", id: "mcp_gateway.reidentify_audit" },
                ],
              },
            },
          },
        },
      }),
      201,
      "Creating the role",
    );
    const email = `privacy-${suffix}@example.com`;
    await skipMails(email);
    expectStatus(
      await callApi({
        method: "POST",
        path: "/api/platform/v1/organization/invitations",
        jar: consoleSession,
        body: {
          data: {
            type: "invitations",
            attributes: { email },
            relationships: { roles: { data: [{ type: "roles", id: role.data.id }] } },
          },
        },
      }),
      201,
      "Inviting the second person",
    );
    const token = /#token=([A-Za-z0-9_-]+)/u.exec(await readMail(email, "invited"))?.[1];
    if (token === undefined) throw new Error("The invitation holds no token.");
    const session = new CookieJar();
    const accepted = await callApi({
      method: "POST",
      path: "/api/platform/v1/auth/invitations/accept",
      jar: session,
      body: { token, displayName: "Petra Privacy" },
      contentType: "application/json",
    });
    ok(accepted.status < 300, `Accepting the invitation answered ${accepted.status}: ${accepted.text}`);
    this.secondSession = session;
  },
);

When("the owner asks in the console who is behind the call's pseudonym", async function (this: E2eWorld) {
  const requested = expectStatus<{ data: Resource }>(
    await callConsole(installation.get().consoleSession, "POST", "/reidentifications", {
      data: {
        type: "reidentifications",
        attributes: { reason: "Incident E2E: someone called a tool nobody granted." },
        relationships: {
          auditRecords: {
            data: [{ type: "audit-records", id: requireValue(this.auditRecordId, "The call") }],
          },
        },
      },
    }),
    201,
    "Requesting the re-identification",
  );
  strictEqual(requested.data.attributes["status"], "requested");
  strictEqual(requested.data.attributes["pseudonym"], this.pseudonym);
  this.reidentificationId = requested.data.id;
});

Then("the owner cannot approve their own request", async function (this: E2eWorld) {
  const refused = expectStatus<{ errors: { code: string }[] }>(
    await callConsole(
      installation.get().consoleSession,
      "POST",
      `/reidentifications/${requireValue(this.reidentificationId, "The request")}/approve`,
      { meta: { reason: "I approve my own request." } },
    ),
    409,
    "The owner's own approval",
  );
  strictEqual(refused.errors[0]?.code, "approver_is_requester");
});

When(
  "the second person approves the request in the console with the comment {string}",
  async function (this: E2eWorld, comment: string) {
    const session = requireValue(this.secondSession, "The second person's session");
    const id = requireValue(this.reidentificationId, "The request");
    // The inbox of the second person lists the request.
    const inbox = expectStatus<{ data: Resource[] }>(
      await callConsole(session, "GET", "/reidentifications?filter[status]=requested"),
      200,
      "The second person's inbox",
    );
    ok(
      inbox.data.some((item) => item.id === id),
      "The inbox does not list the request.",
    );
    const approved = expectStatus<{ data: Resource }>(
      await callConsole(session, "POST", `/reidentifications/${id}/approve`, { meta: { reason: comment } }),
      200,
      "The second person's approval",
    );
    strictEqual(approved.data.attributes["status"], "approved");
  },
);

Then("the second person cannot reveal the identity", async function (this: E2eWorld) {
  const refused = expectStatus<{ errors: { code: string }[] }>(
    await callConsole(
      requireValue(this.secondSession, "The second person's session"),
      "POST",
      `/reidentifications/${requireValue(this.reidentificationId, "The request")}/reveal`,
    ),
    403,
    "The second person's reveal",
  );
  strictEqual(refused.errors[0]?.code, "not_requester");
});

When("the owner reveals the identity in the console", async function (this: E2eWorld) {
  const response = await callConsole(
    installation.get().consoleSession,
    "POST",
    `/reidentifications/${requireValue(this.reidentificationId, "The request")}/reveal`,
  );
  strictEqual(response.headers["cache-control"], "no-store");
  this.revealed = expectStatus<{ data: Resource; meta: { identity: { userId: string } } }>(
    response,
    200,
    "The reveal",
  );
});

Then("the identity is the owner's, and a second reveal is refused", async function (this: E2eWorld) {
  const revealed = requireValue(this.revealed, "The reveal");
  strictEqual(revealed.data.attributes["status"], "revealed");
  strictEqual(revealed.meta.identity.userId, installation.get().ownerId);
  const again = expectStatus<{ errors: { code: string }[] }>(
    await callConsole(
      installation.get().consoleSession,
      "POST",
      `/reidentifications/${requireValue(this.reidentificationId, "The request")}/reveal`,
    ),
    409,
    "The second reveal",
  );
  strictEqual(again.errors[0]?.code, "already_revealed");
});
