import type { IServer, ITemplate } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDiscover } from "./fakeDiscover.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeVersioned } from "./fakeVersioned.ts";

/** The reference of a registration to a template, with the values of its URL's variables. */
type TemplateReference = { id: string; variables?: Record<string, string> } | undefined;

/** The URL a registration names, or that its template's pattern gives; the error answer for a wrong variable. */
function urlOf(
  attributes: Record<string, unknown>,
  template: ITemplate | undefined,
  reference: TemplateReference,
): string | Response {
  let url = (attributes["url"] as string | undefined) ?? "";
  for (const variable of template?.url.variables ?? []) {
    const value = reference?.variables?.[variable.name] ?? "";
    if (!new RegExp(variable.pattern, "u").test(value))
      return fakeFailure(400, "invalid_request", `/data/attributes/template/variables/${variable.name}`);
  }
  if (template !== undefined)
    url = template.url.pattern.replaceAll(
      /\{(\w+)\}/gu,
      (_, name: string) => reference?.variables?.[name] ?? "",
    );
  return url;
}

/** The registered server: waiting for its credential or account, or for approval. */
function serverOf(
  state: IFakeGatewayState,
  attributes: Record<string, unknown>,
  template: ITemplate | undefined,
  { url, prefix }: { readonly url: string; readonly prefix: string },
): IServer {
  const credentialMode = (template?.credentialMode ??
    attributes["credentialMode"]) as IServer["credentialMode"];
  const waitsForCredential = credentialMode === "secret_reference";
  const waitsForAccount = credentialMode === "oauth_per_person";
  return {
    id: fakeNextId(state, "srv"),
    name: (attributes["name"] as string | undefined) ?? template?.name ?? "",
    description: (attributes["description"] as string | undefined) ?? template?.description.en ?? "",
    url,
    prefix,
    owner: attributes["owner"] as IServer["owner"],
    credentialMode,
    status: waitsForCredential || waitsForAccount ? "discovery_pending" : "pending_approval",
    discoveryNextStep: waitsForCredential
      ? "configure_credentials"
      : waitsForAccount
        ? "connect_account"
        : null,
    discoveredAt: waitsForCredential || waitsForAccount ? null : now(),
    statusReason: null,
    isObserved: false,
    template: template === undefined ? null : { id: template.id, version: template.version },
    createdAt: now(),
    updatedAt: now(),
  };
}

/**
 * `POST /v1/servers`: a server given directly or from a template; it lists the tool `search`.
 * @param state The fake gateway's state.
 * @param body The request's body.
 * @returns The answer.
 */
export function fakeRegisterServer(state: IFakeGatewayState, body: string): Response {
  const attributes = (JSON.parse(body) as { data: { attributes: Record<string, unknown> } }).data.attributes;
  const reference = attributes["template"] as TemplateReference;
  const template = state.fixtures.templates.find((candidate) => candidate.id === reference?.id);
  if (reference !== undefined && template === undefined)
    return fakeFailure(400, "invalid_request", "/data/attributes/template/id");
  const url = urlOf(attributes, template, reference);
  if (url instanceof Response) return url;
  if (url.includes("?")) return fakeFailure(400, "invalid_request", "/data/attributes/url");
  if (url.includes("refused")) return fakeFailure(422, "server_url_refused", "/data/attributes/url");
  const prefix = (attributes["prefix"] as string | undefined) ?? template?.suggestedPrefix ?? "";
  if ([...state.servers.values()].some((server) => server.prefix === prefix))
    return fakeFailure(409, "server_prefix_taken", "/data/attributes/prefix");
  const server = serverOf(state, attributes, template, { url, prefix });
  state.servers.set(server.id, server);
  if (server.status === "pending_approval") fakeDiscover(state, server);
  return fakeVersioned(state, "servers", server, 201);
}
