import { jsonApi } from "../http/jsonApi.ts";
import type { ClientSetup } from "../interfaces/ClientSetup.ts";

/** A plain object, not an array or `null`. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether `value` is a client's entry whose fields have the documented types. */
function isClientConfiguration(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    (value.configPath === null || typeof value.configPath === "string") &&
    isRecord(value.config) &&
    (value.command === null || typeof value.command === "string") &&
    (value.installUrl === null || typeof value.installUrl === "string")
  );
}

/** The server entry `slug` of a client configuration under `key` (`mcpServers`, `servers`). */
function serverOf(config: unknown, key: string, slug: string): Record<string, unknown> | undefined {
  const servers = isRecord(config) ? config[key] : undefined;
  const server = isRecord(servers) ? servers[slug] : undefined;
  return isRecord(server) ? server : undefined;
}

/** The JSON a string holds, or `undefined`. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The configuration a Cursor install link carries: Base64 JSON in `config`, for the server `name`. */
function cursorPayloadOf(link: unknown, slug: string): unknown {
  if (typeof link !== "string" || !URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (`${url.protocol}//${url.host}${url.pathname}` !== "cursor://anysphere.cursor-deeplink/mcp/install")
    return undefined;
  if (url.searchParams.get("name") !== slug) return undefined;
  try {
    // The console runs in browsers: no Buffer.
    const bytes = Uint8Array.from(atob(url.searchParams.get("config") ?? ""), (character) =>
      character.charCodeAt(0),
    );
    return parseJson(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

/** The configuration a VS Code install link carries: URL-encoded JSON as its query. */
function vscodePayloadOf(link: unknown): unknown {
  if (typeof link !== "string" || !link.startsWith("vscode:mcp/install?")) return undefined;
  try {
    return parseJson(decodeURIComponent(link.slice("vscode:mcp/install?".length)));
  } catch {
    return undefined;
  }
}

/**
 * Whether every entry of the setup connects to `mcpUrl` and nothing else:
 * each configuration's server, each install link's payload and each
 * command, which must be exactly the documented one (ADR 0020 §3).
 */
function connectsOnlyTo(
  clients: Record<string, Record<string, unknown>>,
  slug: string,
  mcpUrl: string,
): boolean {
  const { claude, cursor, vscode, generic } = clients;
  if (claude === undefined || cursor === undefined || vscode === undefined || generic === undefined)
    return false;
  const http = (server: Record<string, unknown> | undefined): boolean =>
    server !== undefined &&
    server.url === mcpUrl &&
    server.type === "http" &&
    Object.keys(server).length === 2;
  const vscodeServer = { name: slug, type: "http", url: mcpUrl };
  const cursorPayload = cursorPayloadOf(cursor.installUrl, slug);
  const vscodePayload = vscodePayloadOf(vscode.installUrl);
  return (
    http(serverOf(claude.config, "mcpServers", slug)) &&
    claude.command === `claude mcp add --transport http ${slug} '${mcpUrl}'` &&
    claude.installUrl === null &&
    serverOf(cursor.config, "mcpServers", slug)?.url === mcpUrl &&
    cursor.command === null &&
    isRecord(cursorPayload) &&
    cursorPayload.url === mcpUrl &&
    Object.keys(cursorPayload).length === 1 &&
    http(serverOf(vscode.config, "servers", slug)) &&
    vscode.command === `code --add-mcp '${JSON.stringify(vscodeServer)}'` &&
    isRecord(vscodePayload) &&
    JSON.stringify(vscodePayload) === JSON.stringify(vscodeServer) &&
    http(serverOf(generic.config, "mcpServers", slug)) &&
    generic.command === null &&
    generic.installUrl === null
  );
}

/**
 * The client setup of a `client-setups` resource object. Its `mcpUrl`
 * must be the virtual server's MCP path at `origin`, the tenant origin the
 * client calls, and every configuration, install link and command must
 * connect to that URL only, since a person installs or runs them;
 * anything else is a malformed answer of `operation`.
 */
export function toClientSetup(value: unknown, operation: string, origin: string): ClientSetup {
  const setup = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "client-setups" });
  const { clients } = setup;
  if (
    typeof setup.name !== "string" ||
    typeof setup.slug !== "string" ||
    !/^[a-z][a-z0-9-]{0,62}$/u.test(setup.slug) ||
    setup.mcpUrl !== new URL(`/api/mcp-gateway/mcp/${setup.slug}`, origin).href ||
    !isRecord(clients) ||
    !Object.values(clients).every(isClientConfiguration) ||
    !connectsOnlyTo(clients as Record<string, Record<string, unknown>>, setup.slug, setup.mcpUrl)
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  return setup as unknown as ClientSetup;
}
