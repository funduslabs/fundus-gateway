import type { ICatalogVirtualServer, IClientSetup } from "@fundusstack/mcp-gateway-sdk";
import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeGatewayApiPath as API } from "../constants/fakeGatewayApiPath.ts";
import { fakeClientsOf } from "./fakeClientsOf.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeResource } from "./fakeResource.ts";

/** A virtual server of the catalog with the session's connections to the servers its tools need. */
function catalogEntry(
  state: IFakeGatewayState,
  entry: GatewayFixtures["catalog"][number],
): Omit<ICatalogVirtualServer, "mcpUrl"> {
  return {
    ...entry,
    tools: entry.tools.map((tool) =>
      tool.connection === "not_required"
        ? tool
        : {
            ...tool,
            connection: [...state.connections.values()].some(
              (connection) => connection.serverId === tool.serverId && connection.status === "active",
            )
              ? "connected"
              : "missing",
          },
    ),
  };
}

/** `GET /v1/catalog/virtual-servers`: searched, filtered by usability, a page of `catalogPageSize`. */
function listCatalog(state: IFakeGatewayState, query: URLSearchParams): Response {
  const search = query.get("filter[search]")?.toLowerCase();
  const usable = query.get("filter[isUsable]");
  const matches = (...texts: readonly string[]) =>
    search === undefined || texts.some((text) => text.toLowerCase().includes(search));
  const sorted = state.fixtures.catalog.toSorted((left, right) => left.name.localeCompare(right.name));
  const start = Number(query.get("page[after]") ?? 0);
  const end = start + (state.options.catalogPageSize ?? sorted.length);
  const items = sorted.slice(start, end).flatMap((fixture) => {
    const entry = catalogEntry(state, fixture);
    const whole = matches(entry.name, entry.slug, entry.description);
    const shown = entry.tools
      .filter(
        (tool) => whole || matches(tool.exposedName, tool.name, tool.description.en, tool.description.de),
      )
      .filter((tool) => usable === null || String(tool.isUsable) === usable);
    return shown.length === 0 ? [] : [{ ...entry, tools: shown }];
  });
  return fakeDocument({
    data: items.map((item) => fakeResource("catalog-virtual-servers", item)),
    links: {
      next: end < sorted.length ? `${API}/catalog/virtual-servers?page[after]=${end}` : null,
      prev: null,
    },
  });
}

/**
 * The answers below `/v1/catalog/virtual-servers`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export function answerFakeCatalog(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Response {
  if (request.method !== "GET") return fakeFailure(405, "method_not_allowed");
  if (path === "") return listCatalog(state, query);
  const [, id, setup] = /^\/([^/]+)(\/client-setup)?$/u.exec(path) ?? [];
  const fixture = state.fixtures.catalog.find((candidate) => candidate.id === id);
  if (fixture === undefined) return fakeFailure(404, "not_found");
  if (setup === undefined)
    return fakeDocument({ data: fakeResource("catalog-virtual-servers", catalogEntry(state, fixture)) });
  const mcpUrl = new URL(fixture.mcpPath, request.url).href;
  const clientSetup: IClientSetup = {
    id: fixture.id,
    name: fixture.name,
    slug: fixture.slug,
    mcpUrl,
    clients: fakeClientsOf(fixture.slug, mcpUrl),
  };
  return fakeDocument({ data: fakeResource("client-setups", clientSetup) });
}
