/**
 * @file What the seed does as people of the demo: sign in with the mailed
 * code, call the platform's and the gateway's APIs with their console
 * session, call tools as an MCP client. Requests go to the bundle only
 * (`e2e/support/sendRequest.ts`), Mailpit, the stub control port and the
 * stub authorization server, never anywhere else.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { callApi } from "../../e2e/support/callApi.ts";
import { CookieJar } from "../../e2e/support/CookieJar.ts";
import { environment } from "../../e2e/support/environment.ts";
import { expectStatus } from "../../e2e/support/expectStatus.ts";
import type { HttpResponse } from "../../e2e/support/interfaces/HttpResponse.ts";
import { sendRequest } from "../../e2e/support/sendRequest.ts";
import { totpOf } from "../../e2e/support/totpOf.ts";

/** A JSON:API resource. */
export interface Resource {
  readonly id: string;
  readonly type: string;
  readonly attributes: Record<string, unknown>;
  readonly relationships?: Record<string, { readonly data: unknown }>;
}

/** One page of a JSON:API list. */
interface ListPage {
  readonly data: Resource[];
  readonly links?: { readonly next?: string | null };
}

/** The seed's state that outlives it: the authenticators it enrolled, by email. */
export interface SeedState {
  readonly authenticators: Record<string, string>;
}

/** Where the seed keeps its state (`demo/.generated`, never committed). */
const statePath = new URL("../.generated/seed-state.json", import.meta.url);

/** The state of an earlier run, or an empty one. */
export function readState(): SeedState {
  try {
    return JSON.parse(readFileSync(statePath, "utf8")) as SeedState;
  } catch {
    return { authenticators: {} };
  }
}

const state = readState();

/** Mails already read, so a sign-in never takes an older code. */
const readMails = new Set<string>();

/** Mailpit's messages to `to`, newest first. */
async function mailsTo(to: string): Promise<{ ID: string; Subject: string }[]> {
  const url = new URL("/api/v1/search", environment.mailpitUrl);
  url.searchParams.set("query", `to:"${to}"`);
  url.searchParams.set("limit", "200");
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Mailpit answered ${response.status} at ${environment.mailpitUrl}.`);
  return ((await response.json()) as { messages: { ID: string; Subject: string }[] }).messages;
}

/** Marks the mails to `to` there are now as read. */
export async function skipMails(to: string): Promise<void> {
  for (const { ID } of await mailsTo(to)) readMails.add(ID);
}

/** The text of the next unread mail to `to` whose subject contains `subject`, once it arrives. */
export async function readMail(to: string, subject: string): Promise<string> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const mail = (await mailsTo(to)).find(
      ({ ID, Subject }) => !readMails.has(ID) && Subject.includes(subject),
    );
    if (mail !== undefined) {
      readMails.add(mail.ID);
      const response = await fetch(new URL(`/api/v1/message/${mail.ID}`, environment.mailpitUrl));
      return ((await response.json()) as { Text: string }).Text;
    }
    await delay(250);
  }
  throw new Error(`No mail "${subject}" to ${to} arrived in Mailpit.`);
}

/**
 * Signs `email` in, in a new browser: the mailed code and, where the
 * platform asks for one, an authenticator, enrolled the first time and
 * kept in `demo/.generated/seed-state.json` (`demo/code.sh` prints its
 * current code).
 */
export async function signIn(email: string, principalType?: "operator"): Promise<CookieJar> {
  const jar = new CookieJar();
  await skipMails(email);
  const started = expectStatus<{ data: Resource }>(
    await callApi({
      method: "POST",
      path: "/api/platform/v1/auth/sign-ins",
      jar,
      body: {
        data: {
          type: "sign-ins",
          attributes: { email, ...(principalType === undefined ? {} : { principalType }) },
        },
      },
    }),
    201,
    `The sign-in of ${email}`,
  );
  const signInPath = `/api/platform/v1/auth/sign-ins/${started.data.id}`;
  const code = /\b(\d{6})\b/u.exec(await readMail(email, "Your sign-in code"))?.[1];
  if (code === undefined) throw new Error(`The sign-in mail to ${email} holds no code.`);
  const verified = expectStatus<{ data: Resource }>(
    await callApi({
      method: "POST",
      path: `${signInPath}/verify-email-code`,
      jar,
      body: { data: { type: "sign-in-codes", attributes: { code } } },
    }),
    200,
    `The email code of ${email}`,
  );
  const status = verified.data.attributes["status"];
  if (status === "mfa_enrollment_required") {
    const enrolled = expectStatus<{ meta: { secret: string } }>(
      await callApi({
        method: "POST",
        path: `${signInPath}/enroll-mfa`,
        jar,
        body: { data: { type: "mfa-factors", attributes: { name: "Local demo" } } },
      }),
      200,
      `The authenticator enrolment of ${email}`,
    );
    state.authenticators[email] = enrolled.meta.secret;
    writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  } else if (status !== "mfa_required") {
    return jar;
  }
  const secret = state.authenticators[email];
  if (secret === undefined) throw new Error(`${email} has an authenticator the seed does not know.`);
  expectStatus(
    await callApi({
      method: "POST",
      path: `${signInPath}/verify-mfa`,
      jar,
      body: { data: { type: "mfa-codes", attributes: { code: totpOf(secret) } } },
    }),
    200,
    `The authenticator code of ${email}`,
  );
  return jar;
}

/**
 * Calls the platform's API (`/api/platform/v1…`) or the gateway's
 * (`/api/mcp-gateway/v1…`) with a console session. Right after a start the
 * platform may still answer `503` `product_unavailable` for the gateway;
 * such a call never reached it and is sent again.
 */
export async function api(
  jar: CookieJar,
  method: string,
  path: string,
  body?: unknown,
): Promise<HttpResponse> {
  const deadline = Date.now() + 90_000;
  for (;;) {
    const response = await callApi({ method, path, jar, ...(body === undefined ? {} : { body }) });
    if (response.status !== 503 || !response.text.includes("product_unavailable") || Date.now() > deadline) {
      return response;
    }
    await delay(1000);
  }
}

/** `api`, expecting `status`, with the body's `data`. */
export async function expectApi<Data = Resource>(
  jar: CookieJar,
  method: string,
  path: string,
  status: number,
  what: string,
  body?: unknown,
): Promise<Data> {
  return expectStatus<{ data: Data }>(await api(jar, method, path, body), status, what).data;
}

/**
 * Changes attributes of the resource at `path` (`PATCH` with `If-Match`:
 * its current `ETag`, read first) and returns it as changed.
 */
export async function patch(
  jar: CookieJar,
  path: string,
  type: string,
  attributes: Record<string, unknown>,
  what: string,
): Promise<Resource> {
  const current = await api(jar, "GET", path);
  const document = expectStatus<{ data: Resource }>(current, 200, what);
  const response = await sendRequest({
    method: "PATCH",
    url: `${environment.baseUrl}${path}`,
    headers: {
      accept: "application/vnd.api+json",
      "content-type": "application/vnd.api+json",
      "if-match": current.headers["etag"] ?? "",
    },
    body: JSON.stringify({ data: { type, id: document.data.id, attributes } }),
    jar,
  });
  return expectStatus<{ data: Resource }>(response, 200, what).data;
}

/** Every resource of a gateway or platform list, following `links.next`. */
export async function listAll(jar: CookieJar, path: string): Promise<Resource[]> {
  const resources: Resource[] = [];
  let next: string | undefined = path;
  while (next !== undefined) {
    const response: HttpResponse = await api(jar, "GET", next);
    const page: ListPage = expectStatus<ListPage>(response, 200, `GET ${next}`);
    resources.push(...page.data);
    const link: string | null | undefined = page.links?.next;
    next =
      typeof link === "string"
        ? `${new URL(link, environment.baseUrl).pathname}${new URL(link, environment.baseUrl).search}`
        : undefined;
  }
  return resources;
}

/** Polls `check` every second until it returns a value, or fails after `seconds`. */
export async function waitFor<Value>(
  what: string,
  seconds: number,
  check: () => Promise<Value | undefined>,
): Promise<Value> {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`);
    await delay(1000);
  }
}

/** The outcome of one `tools/call` as the client saw it. */
export interface CallOutcome {
  /** `ok`, or the JSON-RPC error's `data.reason` (or code). */
  readonly result: string;
}

/**
 * An MCP client of a person at a virtual server's MCP URL with an access
 * token: `tools/call` over Streamable HTTP (MCP 2026-07-28), as `clientName`.
 */
export function mcpClient(mcpUrl: string, accessToken: string, clientName: string) {
  return {
    async call(tool: string, args: Record<string, unknown>): Promise<CallOutcome> {
      const response = await sendRequest({
        method: "POST",
        url: mcpUrl,
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
          "mcp-protocol-version": "2026-07-28",
          "mcp-method": "tools/call",
          "mcp-name": tool,
          authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: tool,
            arguments: args,
            _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientCapabilities": {},
              "io.modelcontextprotocol/clientInfo": { name: clientName, version: "1.0.0" },
            },
          },
        }),
      });
      if (response.status !== 200) return { result: `http_${response.status}` };
      const messages = (response.headers["content-type"] ?? "").startsWith("text/event-stream")
        ? response.text
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => JSON.parse(line.slice(5)) as Record<string, unknown>)
        : [JSON.parse(response.text) as Record<string, unknown>];
      const answer = messages.findLast((message) => message["id"] === 1);
      const error = answer?.["error"] as { code: number; data?: { reason?: string } } | undefined;
      if (error !== undefined) return { result: error.data?.reason ?? String(error.code) };
      return {
        result:
          (answer?.["result"] as { isError?: boolean } | undefined)?.isError === true ? "tool_error" : "ok",
      };
    },
  };
}
