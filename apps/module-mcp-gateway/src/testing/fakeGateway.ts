import type { VirtualServer } from "@funduslabs/mcp-gateway-sdk";
import type { CreateTestPlatformOptions } from "@funduslabs/module-sdk/testing";
import { fixtureId, gatewayFixtures, type GatewayFixtures } from "./gatewayFixtures.ts";
import { gatewayFetch } from "./gatewayFetch.ts";

/** The path of the gateway's API behind the platform proxy. */
const API = "/api/mcp-gateway/v1";

/** A JSON:API answer. */
function document(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "content-type": "application/vnd.api+json", ...headers } });
}

/** A JSON:API error answer with one error object. */
function failure(status: number, code: string, pointer?: string): Response {
  return document(
    { errors: [{ status: String(status), code, detail: code, ...(pointer ? { source: { pointer } } : {}) }] },
    status,
  );
}

/** A resource object: `id`, `type` and the other members as attributes. */
function resource(type: string, { id, ...attributes }: { readonly id: string }): unknown {
  return { type, id, attributes };
}

/** A list document of one page, without a next page. */
function list(type: string, items: readonly { readonly id: string }[]): Response {
  return document({ data: items.map((item) => resource(type, item)), links: { next: null, prev: null } });
}

/** The tool ids a create or update document selects. */
function toolIdsOf(attributes: Record<string, unknown>): string[] | undefined {
  const tools = attributes["tools"] as { toolId: string }[] | undefined;
  return tools?.map((selection) => selection.toolId);
}

/**
 * A `fetch` handler of the test platform that answers like a gateway with
 * `fixtures`: `/v1/me`, the servers and their tools, and the virtual
 * servers, which it creates, changes and deletes in memory with the rules
 * of the service (unique slug, only tools of approved servers, unique
 * exposed names, `If-Match`, `Idempotency-Key` replays). Anything else is
 * answered by `gatewayFetch`.
 */
export function fakeGateway(
  fixtures: GatewayFixtures = gatewayFixtures,
): NonNullable<CreateTestPlatformOptions["fetch"]> {
  const virtualServers = new Map(
    fixtures.virtualServers.map((virtualServer) => [virtualServer.id, virtualServer]),
  );
  const versions = new Map<string, number>();
  let created = 100;
  // Answers of creates by `Idempotency-Key`, with the body they answered.
  const replays = new Map<string, { readonly body: string; readonly answer: Response }>();
  const etagOf = (id: string) => `"${id}-${versions.get(id) ?? 1}"`;
  const versioned = (virtualServer: VirtualServer, status = 200) =>
    document({ data: resource("virtual-servers", virtualServer) }, status, {
      etag: etagOf(virtualServer.id),
    });

  /** The selection of `toolIds`, or the error answer when one cannot be selected. */
  const select = (
    toolIds: readonly string[],
    current: VirtualServer["tools"],
  ): VirtualServer["tools"] | Response => {
    const selection: VirtualServer["tools"][number][] = [];
    for (const [index, toolId] of toolIds.entries()) {
      const kept = current.find((entry) => entry.toolId === toolId);
      const tool = fixtures.tools.find((candidate) => candidate.id === toolId);
      const server = fixtures.servers.find((candidate) => candidate.id === tool?.serverId);
      if (kept === undefined && (tool === undefined || server?.status !== "approved"))
        return failure(422, "tool_not_selectable", `/data/attributes/tools/${index}/toolId`);
      const entry = kept ?? {
        toolId,
        serverId: tool!.serverId,
        name: tool!.name,
        exposedName: tool!.exposedName,
        available: true,
      };
      if (selection.some((other) => other.exposedName === entry.exposedName))
        return failure(409, "exposed_name_taken", `/data/attributes/tools/${index}/toolId`);
      selection.push(entry);
    }
    return selection;
  };

  /** `POST /v1/virtual-servers` with the service's rules. */
  const createVirtualServer = (document_: { data: { attributes: Record<string, unknown> } }): Response => {
    const attributes = document_.data.attributes;
    const slug = attributes["slug"] as string;
    if ([...virtualServers.values()].some((virtualServer) => virtualServer.slug === slug))
      return failure(409, "virtual_server_slug_taken", "/data/attributes/slug");
    const tools = select(toolIdsOf(attributes) ?? [], []);
    if (tools instanceof Response) return tools;
    created += 1;
    const now = new Date().toISOString();
    const virtualServer: VirtualServer = {
      id: fixtureId("vsr", created),
      name: (attributes["name"] as string).trim(),
      slug,
      description: (attributes["description"] as string | undefined) ?? "",
      tools,
      createdAt: now,
      updatedAt: now,
    };
    virtualServers.set(virtualServer.id, virtualServer);
    return versioned(virtualServer, 201);
  };

  const fallback = gatewayFetch();
  return async (request) => {
    const { pathname, searchParams } = new URL(request.url);
    const method = request.method;
    if (method === "GET" && pathname === `${API}/servers`) {
      const statuses = searchParams.get("filter[status]")?.split(",");
      return list(
        "servers",
        fixtures.servers.filter((server) => statuses === undefined || statuses.includes(server.status)),
      );
    }
    const serverTools = new RegExp(`^${API}/servers/([^/]+)/tools$`, "u").exec(pathname);
    if (method === "GET" && serverTools) {
      return list(
        "tools",
        fixtures.tools.filter((tool) => tool.serverId === serverTools[1]),
      );
    }
    if (method === "GET" && pathname === `${API}/virtual-servers`) {
      const search = searchParams.get("filter[search]")?.toLowerCase();
      return list(
        "virtual-servers",
        [...virtualServers.values()]
          .filter(
            (virtualServer) =>
              search === undefined ||
              [virtualServer.name, virtualServer.slug, virtualServer.description].some((text) =>
                text.toLowerCase().includes(search),
              ),
          )
          .toSorted((left, right) => left.name.localeCompare(right.name)),
      );
    }
    if (method === "POST" && pathname === `${API}/virtual-servers`) {
      const body = await request.text();
      const key = request.headers.get("idempotency-key");
      const replay = key === null ? undefined : replays.get(key);
      if (replay !== undefined)
        return replay.body === body ? replay.answer.clone() : failure(422, "idempotency_key_reused");
      const answer = await createVirtualServer(
        JSON.parse(body) as { data: { attributes: Record<string, unknown> } },
      );
      if (key !== null) replays.set(key, { body, answer: answer.clone() });
      return answer;
    }
    const one = new RegExp(`^${API}/virtual-servers/([^/]+)$`, "u").exec(pathname);
    const virtualServer = one ? virtualServers.get(one[1]!) : undefined;
    if (one && virtualServer === undefined) return failure(404, "not_found");
    if (virtualServer !== undefined) {
      if (method === "GET") return versioned(virtualServer);
      if (request.headers.get("if-match") !== etagOf(virtualServer.id))
        return failure(412, "precondition_failed");
      if (method === "DELETE") {
        virtualServers.delete(virtualServer.id);
        return new Response(null, { status: 204 });
      }
      if (method === "PATCH") {
        const attributes = ((await request.json()) as { data: { attributes: Record<string, unknown> } }).data
          .attributes;
        const toolIds = toolIdsOf(attributes);
        const tools = toolIds === undefined ? virtualServer.tools : select(toolIds, virtualServer.tools);
        if (tools instanceof Response) return tools;
        const changed: VirtualServer = {
          ...virtualServer,
          name: ((attributes["name"] as string | undefined) ?? virtualServer.name).trim(),
          description: (attributes["description"] as string | undefined) ?? virtualServer.description,
          tools,
          updatedAt: new Date().toISOString(),
        };
        virtualServers.set(changed.id, changed);
        versions.set(changed.id, (versions.get(changed.id) ?? 1) + 1);
        return versioned(changed);
      }
    }
    return fallback(request);
  };
}
