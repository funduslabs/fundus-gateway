import { setTimeout as delay } from "node:timers/promises";
import {
  callApi,
  CookieJar,
  environment,
  expectStatus,
  type HttpResponse,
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
): Promise<HttpResponse> {
  const deadline = Date.now() + REGISTRY_TIMEOUT_MS;
  for (;;) {
    const response = await callApi({
      method,
      path: `/api/mcp-gateway${path}`,
      jar,
      ...(body === undefined ? {} : { body }),
    });
    if (response.status !== 503 || !response.text.includes("product_unavailable") || Date.now() > deadline) {
      return response;
    }
    await delay(1000);
  }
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
export async function setUpInstallation(): Promise<Installation> {
  const invitation = await readMail(environment.ownerEmail, "invited");
  const token = /#token=([A-Za-z0-9_-]+)/u.exec(invitation)?.[1];
  if (token === undefined) throw new Error(`The invitation holds no token: ${invitation}`);
  const consoleSession = new CookieJar();
  const accepted = await callApi({
    method: "POST",
    path: "/api/platform/v1/auth/invitations/accept",
    jar: consoleSession,
    body: { data: { type: "invitation-acceptances", attributes: { token, displayName: "Olivia Owner" } } },
  });
  if (accepted.status >= 300)
    throw new Error(`Accepting the invitation answered ${accepted.status}: ${accepted.text}`);
  const me = expectStatus<Document>(
    await callApi({ path: "/api/platform/v1/auth/me", jar: consoleSession }),
    200,
    "The owner's identity",
  );
  const ownerId = me.data.id;

  const products = expectStatus<ListDocument>(
    await callApi({ path: "/api/platform/v1/organization/products", jar: consoleSession }),
    200,
    "The products of the tenant",
  );
  // A product's id is its slug.
  if (!products.data.some(({ id }) => id === "mcp-gateway"))
    throw new Error("The tenant does not have mcp-gateway.");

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
    const ready = api.status === 200 && metadata.status === 200;
    successes = ready ? successes + 1 : 0;
    if (Date.now() > deadline)
      throw new Error("The gateway did not become usable on every platform replica.");
    if (!ready) await delay(1000);
  }
  expectStatus(await callGateway(consoleSession, "POST", "/v1/gateway"), 201, "Provisioning the gateway");
  const server = expectStatus<Document>(
    await callGateway(consoleSession, "POST", "/v1/servers", {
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
  const tools = expectStatus<ListDocument>(
    await callGateway(consoleSession, "GET", `/v1/servers/${server.data.id}/tools`),
    200,
    "The tools of the stub",
  );
  const virtualServer = expectStatus<Document>(
    await callGateway(consoleSession, "POST", "/v1/virtual-servers", {
      data: {
        type: "virtual-servers",
        attributes: {
          name: "Support desk",
          slug: "support",
          tools: tools.data.map(({ id }) => ({ toolId: id })),
        },
      },
    }),
    201,
    "Creating the virtual server",
  );
  return { ownerId, consoleSession, virtualServerId: virtualServer.data.id, serverId: server.data.id };
}
