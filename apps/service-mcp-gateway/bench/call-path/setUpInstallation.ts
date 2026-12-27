import { setTimeout as delay } from "node:timers/promises";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  callApi,
  CookieJar,
  environment,
  expectStatus,
  type IHttpResponse,
  type IInstallationError,
  readMail,
  sendRequest,
} from "@fundusstack/mcp-gateway-installation";
import type { Installation } from "./Installation.ts";

/** The fast stub MCP server of `compose.yaml`, as the gateway reaches it. */
const STUB_URL = "http://mcp-stub:4000/mcp";

/** Calls in a row that must reach the gateway before the scenarios start: more than the platform replicas. */
const CONSECUTIVE_SUCCESSES = 8;

/** A resource document. */
interface Document {
  readonly data: { readonly id: string; readonly attributes: Record<string, unknown> };
}

/** A list document. */
interface ListDocument {
  readonly data: readonly { readonly id: string; readonly attributes: Record<string, unknown> }[];
}

/** How long a platform replica may still call the gateway unreachable: it reads the manifest every minute. */
const REGISTRY_TIMEOUT_MS = 90_000;

/**
 * Calls the gateway's API through the platform's gateway with the owner's
 * console session. Every platform replica registers the gateway on its
 * own, so right after a start one may still answer `503`
 * `product_unavailable`; such a call is tried again, which is safe since
 * the proxy never reached the gateway.
 */
async function callGateway(
  jar: CookieJar,
  method: string,
  path: string,
  body?: unknown,
): Promise<IResult<IHttpResponse, IInstallationError>> {
  const deadline = Date.now() + REGISTRY_TIMEOUT_MS;
  for (;;) {
    const response = await callApi({
      method,
      path: `/api/mcp-gateway${path}`,
      jar,
      ...(body === undefined ? {} : { body }),
    });
    if (
      !response.isOk ||
      response.value.status !== 503 ||
      !response.value.text.includes("product_unavailable") ||
      Date.now() > deadline
    ) {
      return response;
    }
    await delay(1000);
  }
}

/** The JSON body of a call, answered with `status`. */
async function read<Body>(
  answer: Promise<IResult<IHttpResponse, IInstallationError>>,
  status: number,
  what: string,
): Promise<IResult<Body, IInstallationError>> {
  const response = await answer;
  return response.isOk ? expectStatus<Body>(response.value, status, what) : response;
}

/**
 * The first run of a fresh bundle, through the APIs the console uses: the
 * owner accepts the invitation of the platform's first start (the tenant of
 * `setup`), whose products, the MCP Gateway among them, are enabled; the
 * owner provisions the gateway, registers the stub MCP server (approved at
 * once, since the owner holds `approve_servers`) and bundles its tool in
 * the virtual server `support`. The benchmark grants the tool itself
 * (`run.ts`).
 */
export async function setUpInstallation(): Promise<IResult<Installation, IInstallationError>> {
  const invitation = await readMail(environment.ownerEmail, "invited");
  if (!invitation.isOk) return invitation;
  const token = /#token=([A-Za-z0-9_-]+)/u.exec(invitation.value)?.[1];
  if (token === undefined) return err({ detail: `The invitation holds no token: ${invitation.value}` });
  const consoleSession = new CookieJar();
  const accepted = await callApi({
    method: "POST",
    path: "/api/platform/v1/auth/invitation-acceptances",
    jar: consoleSession,
    body: { data: { type: "invitation-acceptances", attributes: { token, displayName: "Olivia Owner" } } },
  });
  if (!accepted.isOk) return accepted;
  if (accepted.value.status >= 300)
    return err({
      detail: `Accepting the invitation answered ${accepted.value.status}: ${accepted.value.text}`,
    });
  const me = await read<Document>(
    callApi({ path: "/api/platform/v1/auth/me", jar: consoleSession }),
    200,
    "The owner's identity",
  );
  if (!me.isOk) return me;
  const ownerId = me.value.data.id;

  const products = await read<ListDocument>(
    callApi({ path: "/api/platform/v1/organization/products", jar: consoleSession }),
    200,
    "The products of the tenant",
  );
  if (!products.isOk) return products;
  // A product's id is its slug.
  if (!products.value.data.some(({ id }) => id === "mcp-gateway"))
    return err({ detail: "The tenant does not have mcp-gateway." });

  // Every platform replica must have read the gateway's manifest: its API and its OAuth resources (the
  // MCP endpoint's metadata, which the sign-in of the MCP client needs) are served once a replica has.
  // A replica whose first reading came before the gateway was up reads it again within a minute. The
  // platform's gateway spreads the calls over the replicas.
  const deadline = Date.now() + REGISTRY_TIMEOUT_MS;
  for (let successes = 0; successes < CONSECUTIVE_SUCCESSES;) {
    const [api, metadata] = await Promise.all([
      callApi({ path: "/api/mcp-gateway/v1/me", jar: consoleSession }),
      sendRequest({
        url: `${environment.baseUrl}/.well-known/oauth-protected-resource/api/mcp-gateway/v1/mcp/support`,
      }),
    ]);
    const ready = api.isOk && api.value.status === 200 && metadata.isOk && metadata.value.status === 200;
    successes = ready ? successes + 1 : 0;
    if (Date.now() > deadline)
      return err({ detail: "The gateway did not become usable on every platform replica." });
    if (!ready) await delay(1000);
  }
  const provisioned = await read(
    callGateway(consoleSession, "POST", "/v1/gateway"),
    201,
    "Provisioning the gateway",
  );
  if (!provisioned.isOk) return provisioned;
  const server = await read<Document>(
    callGateway(consoleSession, "POST", "/v1/servers", {
      data: {
        type: "servers",
        attributes: {
          name: "Jira",
          url: STUB_URL,
          prefix: "jira",
          owner: { type: "user", id: ownerId },
          credentialMode: "none",
        },
      },
    }),
    201,
    "Registering the stub MCP server",
  );
  if (!server.isOk) return server;
  const tools = await read<ListDocument>(
    callGateway(consoleSession, "GET", `/v1/servers/${server.value.data.id}/tools`),
    200,
    "The tools of the stub",
  );
  if (!tools.isOk) return tools;
  const virtualServer = await read<Document>(
    callGateway(consoleSession, "POST", "/v1/virtual-servers", {
      data: {
        type: "virtual-servers",
        attributes: {
          name: "Support desk",
          slug: "support",
          tools: tools.value.data.map(({ id }) => ({ toolId: id })),
        },
      },
    }),
    201,
    "Creating the virtual server",
  );
  if (!virtualServer.isOk) return virtualServer;
  return ok({
    ownerId,
    consoleSession,
    virtualServerId: virtualServer.value.data.id,
    serverId: server.value.data.id,
  });
}
