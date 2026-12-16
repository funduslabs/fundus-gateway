import type {
  Approval,
  AuditRecord,
  CatalogVirtualServer,
  ClientSetup,
  ConnectionAuthorization,
  DenialsOverview,
  KillSwitch,
  PendingOverview,
  Permission,
  Reidentification,
  Server,
  ServerCredentials,
  StoppedOverview,
  UsageOverview,
  VirtualServer,
} from "@fundusstack/mcp-gateway-sdk";
import type { ICreateTestPlatformArgs } from "@fundusstack/module-sdk/testing";
import {
  definitionOf,
  type FixtureTool,
  fixtureId,
  gatewayFixtures,
  type GatewayFixtures,
  testPrincipalId,
} from "../constants/gatewayFixtures.ts";
import { gatewayFetch } from "./gatewayFetch.ts";

/** The path of the gateway's API behind the platform proxy. */
const API = "/api/mcp-gateway/v1";

/** The current time as the gateway writes it. */
function now(): string {
  return new Date().toISOString();
}

/** Base64 of a text's UTF-8. */
function base64Of(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(""));
}

/** The clients of the setup of the virtual server `slug` at `mcpUrl`, as the gateway builds them. */
function clientsOf(slug: string, mcpUrl: string): ClientSetup["clients"] {
  const http = { type: "http", url: mcpUrl };
  const vscodeServer = JSON.stringify({ name: slug, ...http });
  return {
    claude: {
      configPath: ".mcp.json",
      config: { mcpServers: { [slug]: http } },
      command: `claude mcp add --transport http ${slug} '${mcpUrl}'`,
      installUrl: null,
    },
    cursor: {
      configPath: "~/.cursor/mcp.json",
      config: { mcpServers: { [slug]: { url: mcpUrl } } },
      command: null,
      installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?${new URLSearchParams({
        name: slug,
        config: base64Of(JSON.stringify({ url: mcpUrl })),
      })}`,
    },
    vscode: {
      configPath: ".vscode/mcp.json",
      config: { servers: { [slug]: http } },
      command: `code --add-mcp '${vscodeServer}'`,
      installUrl: `vscode:mcp/install?${encodeURIComponent(vscodeServer)}`,
    },
    generic: { configPath: null, config: { mcpServers: { [slug]: http } }, command: null, installUrl: null },
  };
}

/** The range of an overview: `filter[from]` and `filter[to]`, by default the seven days before now. */
function overviewRangeOf(query: URLSearchParams) {
  const to = new Date(query.get("filter[to]") ?? now()).toISOString();
  const from = new Date(query.get("filter[from]") ?? Date.parse(to) - 7 * 24 * 60 * 60 * 1000).toISOString();
  return { from, to };
}

/** Calls and distinct callers of some records, as the overview counts them. */
function countOf(records: readonly AuditRecord[]) {
  return {
    calls: records.length,
    people: new Set(records.map((record) => record.principal)).size,
  };
}

/** The records per value of `key`, most calls first, the ten with the most kept. */
function groupsOf<TKey extends string>(
  records: readonly AuditRecord[],
  keyOf: (record: AuditRecord) => TKey | null,
) {
  const groups = new Map<TKey, AuditRecord[]>();
  for (const record of records) {
    const key = keyOf(record);
    if (key !== null) groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  const sorted = [...groups].toSorted((left, right) => right[1].length - left[1].length);
  return { kept: sorted.slice(0, 10), truncated: sorted.length > 10 };
}

/** The usage counts of some records: calls, callers, denied and only observed. */
function usageOf(records: readonly AuditRecord[]) {
  return {
    ...countOf(records),
    denied: records.filter((record) => record.decision === "denied").length,
    observed: records.filter((record) => record.decision === "observed").length,
  };
}

/** Open requests of one kind and the oldest of them, as the overview counts them. */
function pendingOf(createdAts: readonly string[]) {
  return { count: createdAts.length, oldestCreatedAt: createdAts.toSorted()[0] ?? null };
}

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

/** An overview of the test tenant: its id is the tenant's. */
function overviewResource<TOverview>(type: string, attributes: TOverview): unknown {
  return { type, id: "ten_test", attributes };
}

/** A resource object: `id`, `type` and the other members as attributes. */
function resource(type: string, { id, ...attributes }: { readonly id: string }): unknown {
  return { type, id, attributes };
}

/** The resource object of an approval: its subject is a relationship. */
function approvalResource({ subject, ...approval }: Approval): unknown {
  return { ...(resource("approvals", approval) as object), relationships: { subject: { data: subject } } };
}

/** The resource object of a grant: its server and tool are relationships. */
function permissionResource({ serverId, toolId, ...grant }: Permission): unknown {
  return {
    ...(resource("permissions", grant) as object),
    relationships: {
      server: { data: { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
    },
  };
}

/** The resource object of a kill switch: its server and tool are relationships. */
function killSwitchResource({ serverId, toolId, ...killSwitch }: KillSwitch): unknown {
  return {
    ...(resource("kill-switches", killSwitch) as object),
    relationships: {
      server: { data: serverId === null ? null : { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
    },
  };
}

/** The resource object of an audit record: its virtual server, server, tool and prompt are relationships. */
function auditRecordResource({
  virtualServerId,
  serverId,
  toolId,
  promptId,
  ...record
}: AuditRecord): unknown {
  return {
    ...(resource("audit-records", record) as object),
    relationships: {
      virtualServer: { data: { type: "virtual-servers", id: virtualServerId } },
      server: { data: serverId === null ? null : { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
      prompt: { data: promptId === null ? null : { type: "prompts", id: promptId } },
    },
  };
}

/** The resource object of a re-identification: its cited records are a relationship. */
function reidentificationResource({ auditRecordIds, ...request }: Reidentification): unknown {
  return {
    ...(resource("reidentifications", request) as object),
    relationships: { auditRecords: { data: auditRecordIds.map((id) => ({ type: "audit-records", id })) } },
  };
}

/** A line of an OCSF export of a record: the API Activity attributes the console's tests read. */
function ocsfOf(record: AuditRecord): unknown {
  const action = { allowed: [1, "Allowed"], denied: [2, "Denied"], observed: [3, "Observed"] }[
    record.decision
  ];
  return {
    class_uid: 6003,
    activity_id: 99,
    type_uid: 600399,
    time: Date.parse(record.startedAt),
    action_id: action[0],
    action: action[1],
    message: record.explanation.summary,
    actor: { user: { uid: record.principal } },
    api: { operation: record.method, request: { uid: record.id } },
    metadata: { version: "1.10.0", profiles: ["security_control"], uid: record.id },
  };
}

/** The ids of a `filter[…]` list parameter, `undefined` without it. */
function filterOf(query: URLSearchParams, name: string): string[] | undefined {
  return query.get(`filter[${name}]`)?.split(",");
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

/** The attributes of a JSON:API request document. */
async function attributesOf(request: Request): Promise<Record<string, unknown>> {
  return ((await request.json()) as { data: { attributes: Record<string, unknown> } }).data.attributes;
}

/** A fake gateway: the `fetch` handler of the test platform and what a test changes behind the console's back. */
export type FakeGateway = NonNullable<ICreateTestPlatformArgs["fetch"]> & {
  /**
   * The server with `prefix` lists the tool `name` with a new description,
   * as the gateway's definition check would find it: the tool
   * is `changed` and an approval request with the diff is opened.
   */
  readonly changeDefinition: (prefix: string, name: string, description: string) => void;
  /** Answers from now on as for this user, as another person's session would be answered. */
  readonly actAs: (principalId: string) => void;
  /** The exports answered, with their format and filters. */
  readonly exports: readonly { readonly format: string; readonly filter: Readonly<Record<string, string>> }[];
};

/**
 * A `fetch` handler of the test platform that answers like a gateway with
 * `fixtures`: `/v1/me`, the servers with their tools and credentials, the
 * catalog templates, the approval requests, the virtual servers, the
 * session's catalog with its client setups (searched, filtered by
 * usability, a personal connection `connected` while the session has an
 * active one) and the session's connections (listed and revoked; starting
 * a connection completes it at once, as if the person signed in), which
 * it changes in memory with the rules of the service (unique prefix and
 * slug, a registration opens an approval request, approving a server
 * approves its tools, only tools of approved servers, unique exposed
 * names, blocking only approved servers, `If-Match`, `Idempotency-Key`
 * replays), the grants and the permission check (direct and team grants,
 * observe mode, kill switches), the kill switches, the would-be denials,
 * the recommended permissions, the audit log with its export, the
 * re-identifications with four eyes (the caller is the test user, or whom
 * `actAs` names) and the platform's directory. Registered
 * servers list the tool `search`. Anything else is answered by
 * `gatewayFetch`.
 */
export function fakeGateway(
  fixtures: GatewayFixtures = gatewayFixtures,
  options: {
    /**
     * Whether the registering session holds `approve_servers`: then the
     * service approves a registration at once, by its requester.
     */
    readonly registrantMayApprove?: boolean;
    /**
     * Virtual servers per page of the catalog, read before the filters as
     * the service does, so a filtered page can be empty with a next one; all on one page when left out.
     */
    readonly catalogPageSize?: number;
  } = {},
): FakeGateway {
  const servers = new Map(fixtures.servers.map((server) => [server.id, server]));
  const tools = new Map<string, FixtureTool>(fixtures.tools.map((tool) => [tool.id, tool]));
  const virtualServers = new Map(
    fixtures.virtualServers.map((virtualServer) => [virtualServer.id, virtualServer]),
  );
  const approvals = new Map(fixtures.approvals.map((approval) => [approval.id, approval]));
  const grants = new Map(fixtures.permissions.map((grant) => [grant.id, grant]));
  const killSwitches = new Map(fixtures.killSwitches.map((killSwitch) => [killSwitch.id, killSwitch]));
  const connections = new Map(fixtures.connections.map((connection) => [connection.id, connection]));
  const auditRecords = fixtures.auditRecords;
  const reidentifications = new Map(fixtures.reidentifications.map((request) => [request.id, request]));
  const exports: { format: string; filter: Record<string, string> }[] = [];
  let caller = testPrincipalId;
  const credentials = new Map<string, ServerCredentials>();
  // The definition each tool's pin is the hash of, once approved.
  const pinned = new Map(
    fixtures.tools.flatMap((tool) =>
      tool.approvedDefinitionHash === null
        ? []
        : [
            [
              tool.id,
              { definition: definitionOf(tool), definitionHash: tool.approvedDefinitionHash },
            ] as const,
          ],
    ),
  );
  const versions = new Map<string, number>();
  let created = 100;
  // Answers of creates by `Idempotency-Key`, with the body they answered.
  const replays = new Map<string, { readonly body: string; readonly answer: Response }>();
  const etagOf = (id: string) => `"${id}-${versions.get(id) ?? 1}"`;
  const bump = (id: string) => versions.set(id, (versions.get(id) ?? 1) + 1);
  const versioned = (type: string, item: { readonly id: string }, status = 200) =>
    document({ data: resource(type, item) }, status, { etag: etagOf(item.id) });
  const nextId = (prefix: string) => fixtureId(prefix, (created += 1));
  const me = { type: "user" as const, id: testPrincipalId };
  const session = () => ({ type: "user" as const, id: caller });

  const credentialsOf = (server: Server): ServerCredentials =>
    credentials.get(server.id) ?? {
      id: server.id,
      mode: server.credentialMode,
      reference: null,
      secretStored: false,
      injection: null,
      headerName: null,
      oauth: null,
      updatedAt: null,
    };

  const setServer = (server: Server) => {
    servers.set(server.id, { ...server, updatedAt: now() });
    bump(server.id);
  };

  /** The selection of `toolIds`, or the error answer when one cannot be selected. */
  const select = (
    toolIds: readonly string[],
    current: VirtualServer["tools"],
  ): VirtualServer["tools"] | Response => {
    const selection: VirtualServer["tools"][number][] = [];
    for (const [index, toolId] of toolIds.entries()) {
      const kept = current.find((entry) => entry.toolId === toolId);
      const tool = tools.get(toolId);
      const server = servers.get(tool?.serverId ?? "");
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

  /** Answers a create once per `Idempotency-Key` and body, like the service. */
  const idempotent = async (request: Request, create: (body: string) => Response): Promise<Response> => {
    const body = await request.text();
    const key = request.headers.get("idempotency-key");
    const replay = key === null ? undefined : replays.get(key);
    if (replay !== undefined)
      return replay.body === body ? replay.answer.clone() : failure(422, "idempotency_key_reused");
    const answer = create(body);
    // Only a create that happened is replayed; a refused one may be sent again with the same key.
    if (key !== null && answer.ok) replays.set(key, { body, answer: answer.clone() });
    return answer;
  };

  /** `POST /v1/virtual-servers` with the service's rules. */
  const createVirtualServer = (body: string): Response => {
    const attributes = (JSON.parse(body) as { data: { attributes: Record<string, unknown> } }).data
      .attributes;
    const slug = attributes["slug"] as string;
    if ([...virtualServers.values()].some((virtualServer) => virtualServer.slug === slug))
      return failure(409, "virtual_server_slug_taken", "/data/attributes/slug");
    const selection = select(toolIdsOf(attributes) ?? [], []);
    if (selection instanceof Response) return selection;
    const virtualServer: VirtualServer = {
      id: nextId("vsr"),
      name: (attributes["name"] as string).trim(),
      slug,
      description: (attributes["description"] as string | undefined) ?? "",
      tools: selection,
      createdAt: now(),
      updatedAt: now(),
    };
    virtualServers.set(virtualServer.id, virtualServer);
    return versioned("virtual-servers", virtualServer, 201);
  };

  /** `POST /v1/servers`: a server given directly or from a template; it lists the tool `search`. */
  const registerServer = (body: string): Response => {
    const attributes = (JSON.parse(body) as { data: { attributes: Record<string, unknown> } }).data
      .attributes;
    const reference = attributes["template"] as
      | { id: string; variables?: Record<string, string> }
      | undefined;
    const template = fixtures.templates.find((candidate) => candidate.id === reference?.id);
    if (reference !== undefined && template === undefined)
      return failure(400, "invalid_request", "/data/attributes/template/id");
    let url = (attributes["url"] as string | undefined) ?? "";
    for (const variable of template?.url.variables ?? []) {
      const value = reference?.variables?.[variable.name] ?? "";
      if (!new RegExp(variable.pattern, "u").test(value))
        return failure(400, "invalid_request", `/data/attributes/template/variables/${variable.name}`);
    }
    if (template !== undefined)
      url = template.url.pattern.replaceAll(
        /\{(\w+)\}/gu,
        (_, name: string) => reference?.variables?.[name] ?? "",
      );
    if (url.includes("refused")) return failure(422, "server_url_refused", "/data/attributes/url");
    const prefix = (attributes["prefix"] as string | undefined) ?? template?.suggestedPrefix ?? "";
    if ([...servers.values()].some((server) => server.prefix === prefix))
      return failure(409, "server_prefix_taken", "/data/attributes/prefix");
    const credentialMode = (template?.credentialMode ??
      attributes["credentialMode"]) as Server["credentialMode"];
    const waitsForCredential =
      credentialMode === "secret_reference" ||
      credentialMode === "dynamic_secret" ||
      credentialMode === "stored_secret";
    const waitsForAccount = credentialMode === "oauth_per_person";
    const server: Server = {
      id: nextId("srv"),
      name: (attributes["name"] as string | undefined) ?? template?.name ?? "",
      description: (attributes["description"] as string | undefined) ?? template?.description.en ?? "",
      url,
      prefix,
      owner: attributes["owner"] as Server["owner"],
      credentialMode,
      status: waitsForCredential || waitsForAccount ? "discovery_pending" : "pending_approval",
      discoveryNextStep: waitsForCredential
        ? "configure_credentials"
        : waitsForAccount
          ? "connect_account"
          : null,
      discoveredAt: waitsForCredential || waitsForAccount ? null : now(),
      statusReason: null,
      observed: false,
      template: template === undefined ? null : { id: template.id, version: template.version },
      createdAt: now(),
      updatedAt: now(),
    };
    servers.set(server.id, server);
    if (server.status === "pending_approval") discover(server);
    return versioned("servers", server, 201);
  };

  /** Lists the tool `search` of a server and opens its approval request. */
  const discover = (server: Server) => {
    const id = nextId("tol");
    const tool: FixtureTool = {
      id,
      serverId: server.id,
      name: "search",
      exposedName: `${server.prefix}__search`,
      title: null,
      description: "Finds issues.",
      inputSchema: { type: "object" },
      outputSchema: null,
      annotations: null,
      status: "pending_approval",
      definitionHash: "a".repeat(64),
      approvedDefinitionHash: null,
      approvedAt: null,
      createdAt: now(),
      updatedAt: now(),
    };
    tools.set(id, tool);
    const approval: Approval = {
      id: nextId("apv"),
      subject: { type: "servers", id: server.id },
      subjectType: "servers",
      status: "pending",
      requester: me,
      reason: "The server was registered.",
      policy: { requiredApprovals: 1, separation: "none", decisionReason: "rejection" },
      snapshot: {
        url: server.url,
        credentialMode: server.credentialMode,
        tools: [
          {
            id,
            name: tool.name,
            exposedName: tool.exposedName,
            definition: definitionOf(tool),
            definitionHash: tool.definitionHash,
          },
        ],
      },
      warnings: [],
      decisions: [],
      createdAt: now(),
      closedAt: null,
      closedBy: null,
      withdrawalReason: null,
    };
    approvals.set(approval.id, approval);
    if (options.registrantMayApprove === true) decide(approval, "approved", undefined);
  };

  /** `POST /v1/approvals/{id}/approve|reject`: decides it and what it is about. */
  const decide = (
    approval: Approval,
    outcome: "approved" | "rejected",
    reason: string | undefined,
  ): Response => {
    if (approval.status !== "pending") return failure(409, "approval_closed");
    if (outcome === "rejected" && (reason ?? "").trim() === "")
      return failure(400, "invalid_request", "/meta/reason");
    const decided: Approval = {
      ...approval,
      status: outcome,
      decisions: [
        ...approval.decisions,
        {
          approver: me,
          outcome,
          reason: reason ?? null,
          decidedAt: now(),
          byRequester: approval.requester.id === me.id,
        },
      ],
      closedAt: now(),
      closedBy: me,
    };
    approvals.set(approval.id, decided);
    if (approval.subjectType === "servers") {
      const server = servers.get(approval.subject.id);
      if (server !== undefined) setServer({ ...server, status: outcome });
      for (const tool of tools.values())
        if (tool.serverId === approval.subject.id && outcome === "approved") {
          tools.set(tool.id, {
            ...tool,
            status: "approved",
            approvedDefinitionHash: tool.definitionHash,
            approvedAt: now(),
          });
          pinned.set(tool.id, { definition: definitionOf(tool), definitionHash: tool.definitionHash });
        }
    } else {
      const tool = tools.get(approval.subject.id);
      if (tool !== undefined) {
        tools.set(tool.id, {
          ...tool,
          status: outcome,
          ...(outcome === "approved"
            ? { approvedDefinitionHash: tool.definitionHash, approvedAt: now() }
            : {}),
        });
        if (outcome === "approved")
          pinned.set(tool.id, { definition: definitionOf(tool), definitionHash: tool.definitionHash });
      }
    }
    return document({ data: approvalResource(decided) });
  };

  const changeDefinition = (prefix: string, name: string, description: string) => {
    const server = [...servers.values()].find((candidate) => candidate.prefix === prefix);
    const tool = [...tools.values()].find(
      (candidate) => candidate.serverId === server?.id && candidate.name === name,
    );
    if (server === undefined || tool === undefined) throw new Error(`No tool ${name} of ${prefix}.`);
    const changed: FixtureTool = {
      ...tool,
      description,
      status: "changed",
      definitionHash: [...description]
        .reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 1e15, 7)
        .toString(16)
        .padStart(64, "b"),
      updatedAt: now(),
    };
    tools.set(tool.id, changed);
    // A newer definition withdraws the request of the one before.
    for (const open of approvals.values())
      if (open.subject.id === tool.id && open.status === "pending")
        approvals.set(open.id, {
          ...open,
          status: "withdrawn",
          closedAt: now(),
          closedBy: { type: "system", id: "fundus-mcp-gateway" },
          withdrawalReason: "A newer definition of the tool replaces it.",
        });
    const pin = pinned.get(tool.id) ?? null;
    const approval: Approval = {
      id: nextId("apv"),
      subject: { type: "tools", id: tool.id },
      subjectType: "tools",
      status: "pending",
      requester: { type: "system", id: "fundus-mcp-gateway" },
      reason: "The definition of the tool changed.",
      policy: { requiredApprovals: 1, separation: "none", decisionReason: "rejection" },
      snapshot: {
        serverId: server.id,
        tool: { id: tool.id, name: tool.name, exposedName: tool.exposedName },
        change: pin === null ? "added" : "changed",
        previous: pin,
        current: { definition: definitionOf(changed), definitionHash: changed.definitionHash },
        changedFields: pin === null ? [] : ["description"],
      },
      warnings: [],
      decisions: [],
      createdAt: now(),
      closedAt: null,
      closedBy: null,
      withdrawalReason: null,
    };
    approvals.set(approval.id, approval);
  };

  /** Whether the platform's directory knows the user, team or service account. */
  const inDirectory = (id: string) => fixtures.directory.some((entry) => entry.id === id);

  /** Stores a grant unless the subject holds it already; the new grant, or `undefined`. */
  const addGrant = (wanted: Omit<Permission, "id" | "status" | "createdAt">): Permission | undefined => {
    const exists = [...grants.values()].some(
      (grant) =>
        grant.subject.id === wanted.subject.id &&
        grant.serverId === wanted.serverId &&
        grant.toolId === wanted.toolId &&
        grant.access === wanted.access,
    );
    if (exists) return undefined;
    const grant: Permission = {
      ...wanted,
      subject: {
        ...wanted.subject,
        includeSubteams: wanted.subject.includeSubteams ?? false,
      } as Permission["subject"],
      id: nextId("pgr"),
      status: "active",
      createdAt: now(),
    };
    grants.set(grant.id, grant);
    return grant;
  };

  /** The kill switches not yet released. */
  const inEffect = () => [...killSwitches.values()].filter((killSwitch) => killSwitch.status !== "released");

  /** `GET /v1/tools/{id}/permission-check`, computed like `tool#admit` and `tool#call`. */
  const checkTool = (toolId: string, query: URLSearchParams): Response => {
    const tool = tools.get(toolId);
    const server = servers.get(tool?.serverId ?? "");
    const subjectId = query.get("subjectId") ?? "";
    const subjectType = query.get("subjectType") ?? "";
    if (tool === undefined || server === undefined) return failure(404, "not_found");
    if (!inDirectory(subjectId)) return failure(422, "subject_not_found");
    const stops = inEffect();
    const admitted = !stops.some((killSwitch) => killSwitch.person?.id === subjectId);
    const available =
      admitted &&
      tool.status === "approved" &&
      server.status === "approved" &&
      !stops.some((killSwitch) => killSwitch.toolId === toolId) &&
      !stops.some((killSwitch) => killSwitch.scope === "server" && killSwitch.serverId === server.id);
    const teams = Object.entries(fixtures.teamMembers)
      .filter(([, members]) => members.includes(subjectId))
      .map(([team]) => team);
    const granted = [...grants.values()].some(
      (grant) =>
        grant.status === "active" &&
        (grant.toolId === toolId ||
          (grant.toolId === null && grant.serverId === server.id && grant.access === "tools")) &&
        (grant.subject.id === subjectId ||
          (grant.subject.type === "team" && teams.includes(grant.subject.id))),
    );
    const call = granted && available;
    return document({
      data: {
        type: "tool-permission-checks",
        id: `${toolId}:${subjectId}`,
        attributes: {
          subject: { type: subjectType, id: subjectId },
          allowed: call || (available && server.observed),
          call,
          granted,
          available,
          admitted,
        },
        relationships: { tool: { data: { type: "tools", id: toolId } } },
      },
    });
  };

  /** The answers below `/v1/permissions`. */
  const answerPermissions = async (request: Request, path: string, query: URLSearchParams) => {
    if (path === "" && request.method === "GET") {
      const serverIds = filterOf(query, "server");
      const toolIds = filterOf(query, "tool");
      const subjects = filterOf(query, "subject");
      const items = [...grants.values()]
        .filter((grant) => serverIds === undefined || serverIds.includes(grant.serverId))
        .filter((grant) => toolIds === undefined || toolIds.includes(grant.toolId ?? ""))
        .filter((grant) => subjects === undefined || subjects.includes(grant.subject.id))
        .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
      return document({ data: items.map(permissionResource), links: { next: null, prev: null } });
    }
    if (path === "" && request.method === "POST")
      return idempotent(request, (body) => {
        const { data } = JSON.parse(body) as {
          data: {
            attributes: { access: Permission["access"]; subject: Permission["subject"] };
            relationships: { server?: { data: { id: string } }; tool?: { data: { id: string } } };
          };
        };
        const tool = tools.get(data.relationships.tool?.data.id ?? "");
        const serverId = tool?.serverId ?? data.relationships.server?.data.id ?? "";
        if (
          servers.get(serverId)?.status !== "approved" ||
          (tool !== undefined && tool.status !== "approved")
        )
          return failure(404, "not_found");
        if (!inDirectory(data.attributes.subject.id))
          return failure(422, "subject_not_found", "/data/attributes/subject/id");
        const added = addGrant({
          access: data.attributes.access,
          subject: data.attributes.subject,
          serverId,
          toolId: tool?.id ?? null,
        });
        if (added === undefined) return failure(409, "permission_exists");
        return document({ data: permissionResource(added) }, 201, { etag: etagOf(added.id) });
      });
    const grant = grants.get(path.slice(1));
    if (grant === undefined) return failure(404, "not_found");
    if (request.method === "GET")
      return document({ data: permissionResource(grant) }, 200, { etag: etagOf(grant.id) });
    if (request.method === "DELETE") {
      if (request.headers.get("if-match") !== etagOf(grant.id)) return failure(412, "precondition_failed");
      grants.delete(grant.id);
      return new Response(null, { status: 204 });
    }
    return failure(405, "method_not_allowed");
  };

  /** A kill switch with its `ETag`. */
  const versionedKillSwitch = (killSwitch: KillSwitch, status = 200) =>
    document({ data: killSwitchResource(killSwitch) }, status, { etag: etagOf(killSwitch.id) });

  /** The answers below `/v1/kill-switches`. */
  const answerKillSwitches = async (request: Request, path: string, query: URLSearchParams) => {
    if (path === "" && request.method === "GET") {
      const statuses = filterOf(query, "status");
      const scopes = filterOf(query, "scope");
      const serverIds = filterOf(query, "server");
      const toolIds = filterOf(query, "tool");
      const persons = filterOf(query, "person");
      const items = [...killSwitches.values()]
        .filter((killSwitch) => statuses === undefined || statuses.includes(killSwitch.status))
        .filter((killSwitch) => scopes === undefined || scopes.includes(killSwitch.scope))
        .filter((killSwitch) => serverIds === undefined || serverIds.includes(killSwitch.serverId ?? ""))
        .filter((killSwitch) => toolIds === undefined || toolIds.includes(killSwitch.toolId ?? ""))
        .filter((killSwitch) => persons === undefined || persons.includes(killSwitch.person?.id ?? ""))
        .toSorted((left, right) => right.triggeredAt.localeCompare(left.triggeredAt));
      return document({ data: items.map(killSwitchResource), links: { next: null, prev: null } });
    }
    if (path === "" && request.method === "POST")
      return idempotent(request, (body) => {
        const { data } = JSON.parse(body) as {
          data: {
            attributes: { scope: KillSwitch["scope"]; reason: string; person?: KillSwitch["person"] };
            relationships?: { server?: { data: { id: string } }; tool?: { data: { id: string } } };
          };
        };
        const { scope, reason } = data.attributes;
        const person = data.attributes.person ?? null;
        const tool = tools.get(data.relationships?.tool?.data.id ?? "");
        const serverId =
          scope === "person" ? null : (tool?.serverId ?? data.relationships?.server?.data.id ?? "");
        if (serverId !== null && !servers.has(serverId)) return failure(404, "not_found");
        if (person !== null && !inDirectory(person.id))
          return failure(422, "subject_not_found", "/data/attributes/person/id");
        const toolId = scope === "tool" ? (tool?.id ?? null) : null;
        if (
          inEffect().some(
            (other) =>
              other.scope === scope &&
              (scope === "person"
                ? other.person?.id === person?.id
                : scope === "tool"
                  ? other.toolId === toolId
                  : other.serverId === serverId),
          )
        )
          return failure(409, "kill_switch_exists");
        const killSwitch: KillSwitch = {
          id: nextId("ksw"),
          scope,
          person,
          reason: reason.trim(),
          status: "active",
          triggeredAt: now(),
          triggeredBy: me,
          releaseReason: null,
          releasedAt: null,
          releasedBy: null,
          serverId,
          toolId,
        };
        killSwitches.set(killSwitch.id, killSwitch);
        return versionedKillSwitch(killSwitch, 201);
      });
    const [, id = "", action] = /^\/([^/]+)(?:\/(release))?$/u.exec(path) ?? [];
    const killSwitch = killSwitches.get(id);
    if (killSwitch === undefined) return failure(404, "not_found");
    if (action === undefined && request.method === "GET") return versionedKillSwitch(killSwitch);
    if (action === "release" && request.method === "POST") {
      if (killSwitch.status === "released") return failure(409, "kill_switch_released");
      const reason = ((await request.json()) as { meta: { reason: string } }).meta.reason;
      const released: KillSwitch = {
        ...killSwitch,
        status: "released",
        releaseReason: reason,
        releasedAt: now(),
        releasedBy: me,
      };
      killSwitches.set(id, released);
      bump(id);
      return versionedKillSwitch(released);
    }
    return failure(405, "method_not_allowed");
  };

  /** `GET /v1/would-be-denials` of the last seven days, narrowed to `filter[server]`. */
  const answerWouldBeDenials = (query: URLSearchParams) => {
    const serverIds = filterOf(query, "server");
    const { groups, ...totals } = fixtures.wouldBeDenials;
    const kept = groups.filter((group) => serverIds === undefined || serverIds.includes(group.serverId));
    const narrowed =
      serverIds === undefined
        ? totals
        : { ...totals, calls: kept.reduce((sum, group) => sum + group.calls, 0), tools: kept.length };
    const to = new Date();
    const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
    return document({
      data: kept.map(({ serverId, toolId, ...group }) => ({
        ...(resource("would-be-denials", group) as object),
        relationships: {
          server: { data: { type: "servers", id: serverId } },
          tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
        },
      })),
      links: { next: null, prev: null },
      meta: { ...narrowed, from: from.toISOString(), to: to.toISOString() },
    });
  };

  /** The platform's directory below `/api/platform/v1/organization`, searched by name or email. */
  const answerDirectory = (type: string, rest: string, query: URLSearchParams) => {
    const entries = fixtures.directory.filter((entry) => entry.type === type);
    if (rest === "") {
      const search = query.get("filter[search]")?.toLowerCase();
      return document({
        data: entries.filter(
          (entry) =>
            search === undefined ||
            ["displayName", "email", "name"].some((key) =>
              String(entry.attributes[key] ?? "")
                .toLowerCase()
                .includes(search),
            ),
        ),
        links: { next: null },
      });
    }
    const entry = entries.find((candidate) => `/${candidate.id}` === rest);
    return entry === undefined ? failure(404, "not_found") : document({ data: entry });
  };

  /** The answers below `/v1/servers`. */
  const answerServers = async (request: Request, path: string, query: URLSearchParams) => {
    const method = request.method;
    if (path === "") {
      if (method === "POST") return idempotent(request, registerServer);
      const statuses = query.get("filter[status]")?.split(",");
      const owners = query.get("filter[owner]")?.split(",");
      const search = query.get("filter[search]")?.toLowerCase();
      return list(
        "servers",
        [...servers.values()]
          .filter((server) => statuses === undefined || statuses.includes(server.status))
          .filter((server) => owners === undefined || owners.includes(server.owner.id))
          .filter(
            (server) =>
              search === undefined ||
              [server.name, server.description, server.prefix].some((text) =>
                text.toLowerCase().includes(search),
              ),
          )
          .toSorted((left, right) => left.name.localeCompare(right.name)),
      );
    }
    const [, id = "", child] = /^\/([^/]+)(?:\/(.+))?$/u.exec(path) ?? [];
    const server = servers.get(id);
    if (server === undefined) return failure(404, "not_found");
    if (child === "tools" && method === "GET")
      return list(
        "tools",
        [...tools.values()]
          .filter((tool) => tool.serverId === id)
          .map(({ serverId: _serverId, ...tool }) => tool)
          .toSorted((left, right) => left.name.localeCompare(right.name)),
      );
    if (child === "recommended-permissions" && method === "GET")
      return document(
        {
          data: (fixtures.recommendations[id] ?? []).map((recommendation) =>
            resource("recommended-permissions", recommendation),
          ),
          links: { next: null, prev: null },
        },
        200,
        { etag: etagOf(`recommendations:${id}`) },
      );
    if (child === "apply-recommended-permissions" && method === "POST") {
      if (request.headers.get("if-match") !== etagOf(`recommendations:${id}`))
        return failure(412, "precondition_failed");
      const applied = (await request.json()) as {
        data: { attributes: { grants: { recommendation: string; grantees: Permission["subject"][] }[] } };
      };
      for (const { recommendation, grantees } of applied.data.attributes.grants) {
        const recommended = (fixtures.recommendations[id] ?? []).find(
          (candidate) => candidate.recommendation === recommendation,
        );
        for (const grantee of grantees) {
          if (!inDirectory(grantee.id)) return failure(422, "grantee_unknown", "/data/attributes/grants");
          for (const tool of recommended?.tools ?? [])
            addGrant({ access: "tools", subject: grantee, serverId: id, toolId: tool.id });
        }
      }
      return versioned("servers", server);
    }
    if (child === "credentials") {
      const current = credentialsOf(server);
      const credentialsKey = `credentials:${id}`;
      const answerCredentials = (item: ServerCredentials) =>
        document({ data: resource("server-credentials", item) }, 200, { etag: etagOf(credentialsKey) });
      if (method === "GET") return answerCredentials(current);
      if (request.headers.get("if-match") !== etagOf(credentialsKey))
        return failure(412, "precondition_failed");
      const attributes = await attributesOf(request);
      // A stored secret is only written: the fake keeps whether one is stored, never its value.
      const stored = current.mode === "stored_secret";
      if (stored !== "secret" in attributes) return failure(409, "credentials_not_configurable");
      if (!stored && current.mode !== "secret_reference" && current.mode !== "dynamic_secret")
        return failure(409, "credentials_not_configurable");
      const reference = stored ? null : (attributes["reference"] as string | null);
      if (reference !== null && !/^(vault|azkv):\/\//u.test(reference))
        return failure(400, "invalid_request", "/data/attributes/reference");
      const configured = stored ? attributes["secret"] !== null : reference !== null;
      const changed: ServerCredentials = {
        ...current,
        reference,
        secretStored: stored && configured,
        injection: configured ? (attributes["injection"] as ServerCredentials["injection"]) : null,
        headerName: configured ? ((attributes["headerName"] as string | undefined) ?? null) : null,
        updatedAt: now(),
      };
      credentials.set(id, changed);
      bump(credentialsKey);
      if (configured && server.status === "discovery_pending") {
        const discovered: Server = {
          ...server,
          status: "pending_approval",
          discoveryNextStep: null,
          discoveredAt: now(),
        };
        servers.set(id, discovered);
        bump(id);
        discover(discovered);
      }
      return answerCredentials(changed);
    }
    if (child !== undefined) return failure(404, "not_found");
    if (method === "GET") return versioned("servers", server);
    if (request.headers.get("if-match") !== etagOf(id)) return failure(412, "precondition_failed");
    if (method === "PATCH") {
      const attributes = await attributesOf(request);
      if (typeof attributes["observed"] === "boolean") {
        setServer({ ...server, observed: attributes["observed"] });
        return versioned("servers", servers.get(id)!);
      }
      const status = attributes["status"] as "approved" | "blocked" | undefined;
      if (status === undefined) return failure(400, "invalid_request", "/data/attributes");
      if (server.status !== status && server.status !== (status === "blocked" ? "approved" : "blocked"))
        return failure(409, "server_status_transition_forbidden", "/data/attributes/status");
      setServer({ ...server, status, statusReason: (attributes["reason"] as string | undefined) ?? null });
      return versioned("servers", servers.get(id)!);
    }
    return failure(405, "method_not_allowed");
  };

  /** The answers below `/v1/approvals`. */
  const answerApprovals = async (request: Request, path: string, query: URLSearchParams) => {
    if (path === "" && request.method === "GET") {
      const statuses = query.get("filter[status]")?.split(",");
      const subjects = query.get("filter[subject]")?.split(",");
      const subjectTypes = query.get("filter[subjectType]")?.split(",");
      const items = [...approvals.values()]
        .filter((approval) => statuses === undefined || statuses.includes(approval.status))
        .filter((approval) => subjects === undefined || subjects.includes(approval.subject.id))
        .filter((approval) => subjectTypes === undefined || subjectTypes.includes(approval.subjectType))
        .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
      return document({ data: items.map(approvalResource), links: { next: null, prev: null } });
    }
    const [, id = "", action] = /^\/([^/]+)(?:\/(approve|reject))?$/u.exec(path) ?? [];
    const approval = approvals.get(id);
    if (approval === undefined) return failure(404, "not_found");
    if (action === undefined && request.method === "GET")
      return document({ data: approvalResource(approval) });
    if (action !== undefined && request.method === "POST") {
      const text = await request.text();
      const reason =
        text === "" ? undefined : (JSON.parse(text) as { meta?: { reason?: string } }).meta?.reason;
      return decide(approval, action === "approve" ? "approved" : "rejected", reason);
    }
    return failure(405, "method_not_allowed");
  };

  /** The answers below `/v1/virtual-servers`. */
  const answerVirtualServers = async (request: Request, path: string, query: URLSearchParams) => {
    const method = request.method;
    if (path === "" && method === "GET") {
      const search = query.get("filter[search]")?.toLowerCase();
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
    if (path === "" && method === "POST") return idempotent(request, createVirtualServer);
    const virtualServer = virtualServers.get(path.slice(1));
    if (virtualServer === undefined) return failure(404, "not_found");
    if (method === "GET") return versioned("virtual-servers", virtualServer);
    if (request.headers.get("if-match") !== etagOf(virtualServer.id))
      return failure(412, "precondition_failed");
    if (method === "DELETE") {
      virtualServers.delete(virtualServer.id);
      return new Response(null, { status: 204 });
    }
    const attributes = await attributesOf(request);
    const toolIds = toolIdsOf(attributes);
    const selection = toolIds === undefined ? virtualServer.tools : select(toolIds, virtualServer.tools);
    if (selection instanceof Response) return selection;
    const changed: VirtualServer = {
      ...virtualServer,
      name: ((attributes["name"] as string | undefined) ?? virtualServer.name).trim(),
      description: (attributes["description"] as string | undefined) ?? virtualServer.description,
      tools: selection,
      updatedAt: now(),
    };
    virtualServers.set(changed.id, changed);
    bump(changed.id);
    return versioned("virtual-servers", changed);
  };

  /** A virtual server of the catalog with the session's connections to the servers its tools need. */
  const catalogEntry = (entry: GatewayFixtures["catalog"][number]): Omit<CatalogVirtualServer, "mcpUrl"> => ({
    ...entry,
    tools: entry.tools.map((tool) =>
      tool.connection === "not_required"
        ? tool
        : {
            ...tool,
            connection: [...connections.values()].some(
              (connection) => connection.serverId === tool.serverId && connection.status === "active",
            )
              ? "connected"
              : "missing",
          },
    ),
  });

  /** The answers below `/v1/catalog/virtual-servers`. */
  const answerCatalog = (request: Request, path: string, query: URLSearchParams) => {
    if (request.method !== "GET") return failure(405, "method_not_allowed");
    if (path === "") {
      const search = query.get("filter[search]")?.toLowerCase();
      const usable = query.get("filter[usable]");
      const matches = (...texts: readonly string[]) =>
        search === undefined || texts.some((text) => text.toLowerCase().includes(search));
      const sorted = fixtures.catalog.toSorted((left, right) => left.name.localeCompare(right.name));
      const start = Number(query.get("page[after]") ?? 0);
      const end = start + (options.catalogPageSize ?? sorted.length);
      const items = sorted.slice(start, end).flatMap((fixture) => {
        const entry = catalogEntry(fixture);
        const whole = matches(entry.name, entry.slug, entry.description);
        const shown = entry.tools
          .filter(
            (tool) => whole || matches(tool.exposedName, tool.name, tool.description.en, tool.description.de),
          )
          .filter((tool) => usable === null || String(tool.usable) === usable);
        return shown.length === 0 ? [] : [{ ...entry, tools: shown }];
      });
      return document({
        data: items.map((item) => resource("catalog-virtual-servers", item)),
        links: {
          next: end < sorted.length ? `${API}/catalog/virtual-servers?page[after]=${end}` : null,
          prev: null,
        },
      });
    }
    const [, id, setup] = /^\/([^/]+)(\/client-setup)?$/u.exec(path) ?? [];
    const fixture = fixtures.catalog.find((candidate) => candidate.id === id);
    if (fixture === undefined) return failure(404, "not_found");
    if (setup === undefined)
      return document({ data: resource("catalog-virtual-servers", catalogEntry(fixture)) });
    const mcpUrl = new URL(fixture.mcpPath, request.url).href;
    const clientSetup: ClientSetup = {
      id: fixture.id,
      name: fixture.name,
      slug: fixture.slug,
      mcpUrl,
      clients: clientsOf(fixture.slug, mcpUrl),
    };
    return document({ data: resource("client-setups", clientSetup) });
  };

  /**
   * `POST /v1/connection-authorizations` for a server of the catalog whose
   * tools need a personal connection; the session's connection to it is
   * made at once, as if the person signed in at the target system.
   */
  const authorizeConnection = async (request: Request) => {
    const { serverId } = (await attributesOf(request)) as { serverId: string };
    const tool = fixtures.catalog
      .flatMap((entry) => entry.tools)
      .find((candidate) => candidate.serverId === serverId);
    if (tool === undefined) return failure(404, "not_found");
    if (tool.connection === "not_required") return failure(409, "connection_not_required");
    for (const [id, connection] of connections) if (connection.serverId === serverId) connections.delete(id);
    const id = nextId("mcn");
    connections.set(id, {
      id,
      serverId,
      serverName: tool.serverName,
      status: "active",
      connectedAt: now(),
      lastUsedAt: null,
      scopes: null,
    });
    const authorization: ConnectionAuthorization = {
      id: nextId("mca"),
      serverId,
      authorizationUrl: `https://auth.example.com/authorize?state=${id}`,
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    };
    return document({ data: resource("connection-authorizations", authorization) }, 201);
  };

  /** The records the `filter[…]` parameters select, newest first, as the gateway reads them. */
  const selectRecords = (query: URLSearchParams) => {
    const from = query.get("filter[from]");
    const to = query.get("filter[to]");
    const lists = {
      decision: filterOf(query, "decision"),
      virtualServer: filterOf(query, "virtualServer"),
      server: filterOf(query, "server"),
      tool: filterOf(query, "tool"),
      principal: filterOf(query, "principal"),
    };
    const valueOf = {
      decision: (record: AuditRecord) => record.decision,
      virtualServer: (record: AuditRecord) => record.virtualServerId,
      server: (record: AuditRecord) => record.serverId,
      tool: (record: AuditRecord) => record.toolId,
      principal: (record: AuditRecord) => record.principal,
    };
    return auditRecords
      .filter((record) => from === null || record.startedAt >= new Date(from).toISOString())
      .filter((record) => to === null || record.startedAt < new Date(to).toISOString())
      .filter((record) =>
        (Object.keys(lists) as (keyof typeof lists)[]).every(
          (name) => lists[name] === undefined || lists[name].includes(valueOf[name](record) ?? ""),
        ),
      )
      .toSorted((left, right) => right.startedAt.localeCompare(left.startedAt));
  };

  /** The answers below `/v1/audit-records`. */
  const answerAuditRecords = (request: Request, path: string, query: URLSearchParams) => {
    if (request.method !== "GET") return failure(405, "method_not_allowed");
    if (path === "") {
      // Cursor pages as the gateway answers them: `page[size]` records after the `page[after]` cursor.
      const size = Number(query.get("page[size]") ?? "50");
      const offset = Number(query.get("page[after]") ?? "0");
      const selected = selectRecords(query);
      const end = offset + size;
      return document({
        data: selected.slice(offset, end).map(auditRecordResource),
        links: { next: end < selected.length ? `${API}/audit-records?page[after]=${end}` : null, prev: null },
      });
    }
    if (path === "/export") {
      if (query.get("filter[from]") === null) return failure(400, "invalid_request", "filter[from]");
      const format = query.get("format") ?? "json";
      exports.push({
        format,
        filter: Object.fromEntries([...query.entries()].filter(([name]) => name.startsWith("filter["))),
      });
      // Only the calls that had ended when the export ran.
      const end = Math.min(Date.parse(query.get("filter[to]") ?? now()), Date.now());
      const lines = selectRecords(query)
        .filter((record) => record.finishedAt !== null && Date.parse(record.finishedAt) <= end)
        .toReversed()
        .map((record) => {
          const { explanation: _explanation, ...line } = record;
          return JSON.stringify(format === "ocsf" ? ocsfOf(record) : line);
        });
      return new Response(lines.map((line) => `${line}\n`).join(""), {
        headers: { "content-type": "application/x-ndjson" },
      });
    }
    const record = auditRecords.find((candidate) => `/${candidate.id}` === path);
    return record === undefined ? failure(404, "not_found") : document({ data: auditRecordResource(record) });
  };

  /** The answers below `/v1/reidentifications`, with the four-eyes rules. */
  const answerReidentifications = async (request: Request, path: string, query: URLSearchParams) => {
    if (path === "" && request.method === "GET") {
      const statuses = filterOf(query, "status");
      const items = [...reidentifications.values()]
        .filter((item) => statuses === undefined || statuses.includes(item.status))
        .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
      return document({ data: items.map(reidentificationResource), links: { next: null, prev: null } });
    }
    if (path === "" && request.method === "POST") {
      const body = (await request.json()) as {
        data: { attributes: { reason: string }; relationships: { auditRecords: { data: { id: string }[] } } };
      };
      const reason = body.data.attributes.reason;
      const ids = body.data.relationships.auditRecords.data.map(({ id }) => id);
      if (reason.length < 20 || reason.length > 2000)
        return failure(400, "invalid_request", "/data/attributes/reason");
      const cited = ids.map((id) => auditRecords.find((record) => record.id === id));
      if (cited.some((record) => record === undefined)) return failure(404, "not_found");
      const pseudonym = cited[0]!.principal;
      if (cited.some((record) => record!.principal !== pseudonym))
        return failure(422, "invalid_request", "/data/relationships/auditRecords");
      if (
        [...reidentifications.values()].some(
          (item) => item.pseudonym === pseudonym && item.status === "requested",
        )
      )
        return failure(409, "reidentification_open");
      const createdAt = now();
      const requested: Reidentification = {
        id: nextId("rid"),
        status: "requested",
        closeReason: null,
        pseudonym,
        reason,
        requester: session(),
        decision: null,
        createdAt,
        approvedAt: null,
        revealedAt: null,
        closedAt: null,
        expiresAt: new Date(Date.parse(createdAt) + 7 * 24 * 60 * 60 * 1000).toISOString(),
        auditRecordIds: ids,
      };
      reidentifications.set(requested.id, requested);
      return document({ data: reidentificationResource(requested) }, 201);
    }
    const [, id = "", action] = /^\/([^/]+)(?:\/(approve|reject|reveal))?$/u.exec(path) ?? [];
    const item = reidentifications.get(id);
    if (item === undefined) return failure(404, "not_found");
    if (action === undefined && request.method === "GET")
      return document({ data: reidentificationResource(item) });
    if ((action === "approve" || action === "reject") && request.method === "POST") {
      const reason = ((await request.json()) as { meta?: { reason?: string } }).meta?.reason ?? "";
      if (reason.trim() === "") return failure(400, "invalid_request", "/meta/reason");
      if (item.requester.id === caller) return failure(409, "approver_is_requester");
      if (item.status !== "requested") return failure(409, "approval_already_decided");
      const decidedAt = now();
      const approved = action === "approve";
      const decided: Reidentification = {
        ...item,
        status: approved ? "approved" : "rejected",
        decision: {
          approver: session(),
          outcome: approved ? "approved" : "rejected",
          comment: reason,
          decidedAt,
        },
        approvedAt: approved ? decidedAt : null,
        closedAt: approved ? null : decidedAt,
        expiresAt: approved ? new Date(Date.parse(decidedAt) + 24 * 60 * 60 * 1000).toISOString() : null,
      };
      reidentifications.set(id, decided);
      return document({ data: reidentificationResource(decided) });
    }
    if (action === "reveal" && request.method === "POST") {
      if (item.requester.id !== caller) return failure(403, "not_requester");
      if (item.status === "revealed") return failure(409, "already_revealed");
      if (item.status !== "approved") return failure(409, "reidentification_not_approved");
      // Nothing is disclosed late, nor for a person who was deleted.
      if (item.expiresAt === null || Date.parse(item.expiresAt) <= Date.now())
        return failure(409, "reveal_window_closed");
      const identity = fixtures.identities[item.pseudonym];
      if (identity === undefined) {
        reidentifications.set(id, {
          ...item,
          status: "closed",
          closeReason: "subject_erased",
          closedAt: now(),
          expiresAt: null,
        });
        return failure(409, "subject_erased");
      }
      const revealed: Reidentification = { ...item, status: "revealed", revealedAt: now(), expiresAt: null };
      reidentifications.set(id, revealed);
      return document({
        data: reidentificationResource(revealed),
        meta: {
          identity: {
            ...identity,
            clients: item.auditRecordIds.map((auditRecordId) => ({
              auditRecordId,
              clientId: "app_claude",
              clientName: "Claude",
            })),
          },
        },
      });
    }
    return failure(405, "method_not_allowed");
  };

  /** The current name of a server, `null` for a removed one. */
  const serverName = (id: string) => servers.get(id)?.name ?? null;

  /** The answers below `/v1/overview`, counted from the fixtures' audit records and state. */
  const answerOverview = (path: string, query: URLSearchParams) => {
    if (path === "/denials" || path === "/usage") {
      const range = overviewRangeOf(query);
      const inRange = auditRecords.filter(
        (record) => record.startedAt >= range.from && record.startedAt < range.to,
      );
      if (path === "/denials") {
        const denied = inRange.filter((record) => record.decision === "denied");
        const byServer = groupsOf(denied, (record) => record.serverId);
        const byTool = groupsOf(denied, (record) => record.toolId);
        const byReason = groupsOf(denied, (record) => record.reason);
        return document({
          data: overviewResource<DenialsOverview>("denials-overviews", {
            ...range,
            ...countOf(denied),
            tools: new Set(denied.map((record) => record.toolId).filter((id) => id !== null)).size,
            servers: new Set(denied.map((record) => record.serverId).filter((id) => id !== null)).size,
            byReason: byReason.kept.map(([reason, records]) => ({ reason, ...countOf(records) })),
            byServer: byServer.kept.map(([serverId, records]) => ({
              serverId,
              serverName: serverName(serverId),
              ...countOf(records),
            })),
            byTool: byTool.kept.map(([toolId, records]) => ({
              toolId,
              toolName: tools.get(toolId)?.name ?? null,
              serverId: records[0]!.serverId!,
              serverName: serverName(records[0]!.serverId!),
              ...countOf(records),
            })),
            truncated: { servers: byServer.truncated, tools: byTool.truncated },
          }),
        });
      }
      const byServer = groupsOf(inRange, (record) => record.serverId);
      const byVirtualServer = groupsOf(inRange, (record) => record.virtualServerId);
      return document({
        data: overviewResource<UsageOverview>("usage-overviews", {
          ...range,
          ...usageOf(inRange),
          servers: new Set(inRange.map((record) => record.serverId).filter((id) => id !== null)).size,
          virtualServers: new Set(inRange.map((record) => record.virtualServerId).filter((id) => id !== null))
            .size,
          byServer: byServer.kept.map(([serverId, records]) => ({
            serverId,
            serverName: serverName(serverId),
            ...usageOf(records),
          })),
          byVirtualServer: byVirtualServer.kept.map(([virtualServerId, records]) => ({
            virtualServerId,
            virtualServerName: virtualServers.get(virtualServerId)?.name ?? null,
            ...usageOf(records),
          })),
          truncated: { servers: byServer.truncated, virtualServers: byVirtualServer.truncated },
        }),
      });
    }
    if (path === "/pending") {
      const open = [...approvals.values()].filter((approval) => approval.status === "pending");
      return document({
        data: overviewResource<PendingOverview>("pending-overviews", {
          approvals: {
            servers: pendingOf(
              open
                .filter((approval) => approval.subjectType === "servers")
                .map((approval) => approval.createdAt),
            ),
            tools: pendingOf(
              open
                .filter((approval) => approval.subjectType === "tools")
                .map((approval) => approval.createdAt),
            ),
          },
          // Requests of others only: the requester never decides their own.
          reidentifications: pendingOf(
            [...reidentifications.values()]
              .filter((request) => request.status === "requested" && request.requester.id !== caller)
              .map((request) => request.createdAt),
          ),
        }),
      });
    }
    if (path === "/stopped") {
      const stopping = [...killSwitches.values()]
        .filter((killSwitch) => killSwitch.status === "active" || killSwitch.status === "releasing")
        .toSorted((left, right) => right.triggeredAt.localeCompare(left.triggeredAt));
      const blocked = [...servers.values()]
        .filter((server) => server.status === "blocked")
        .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt));
      return document({
        data: overviewResource<StoppedOverview>("stopped-overviews", {
          killSwitches: {
            servers: stopping.filter((killSwitch) => killSwitch.scope === "server").length,
            tools: stopping.filter((killSwitch) => killSwitch.scope === "tool").length,
            persons: stopping.filter((killSwitch) => killSwitch.scope === "person").length,
            latest: stopping
              .filter((killSwitch) => killSwitch.scope !== "person")
              .slice(0, 10)
              .map((killSwitch) => ({
                killSwitchId: killSwitch.id,
                scope: killSwitch.scope as "server" | "tool",
                status: killSwitch.status as "active" | "releasing",
                serverId: killSwitch.serverId!,
                serverName: serverName(killSwitch.serverId!),
                toolId: killSwitch.toolId,
                toolName: killSwitch.toolId === null ? null : (tools.get(killSwitch.toolId)?.name ?? null),
                triggeredAt: killSwitch.triggeredAt,
              })),
          },
          blockedServers: {
            count: blocked.length,
            latest: blocked.slice(0, 10).map((server) => ({ serverId: server.id, serverName: server.name })),
          },
        }),
      });
    }
    return failure(404, "not_found");
  };

  const fallback = gatewayFetch();
  const answer = async (request: Request): Promise<Response> => {
    const { pathname, searchParams } = new URL(request.url);
    const [, collection, rest = ""] = new RegExp(`^${API}/([a-z-]+)(/.*)?$`, "u").exec(pathname) ?? [];
    if (collection === "servers") return answerServers(request, rest, searchParams);
    if (collection === "approvals") return answerApprovals(request, rest, searchParams);
    if (collection === "virtual-servers") return answerVirtualServers(request, rest, searchParams);
    if (collection === "permissions") return answerPermissions(request, rest, searchParams);
    if (collection === "kill-switches") return answerKillSwitches(request, rest, searchParams);
    if (collection === "audit-records") return answerAuditRecords(request, rest, searchParams);
    if (collection === "reidentifications") return answerReidentifications(request, rest, searchParams);
    if (collection === "overview" && request.method === "GET") return answerOverview(rest, searchParams);
    if (collection === "would-be-denials" && request.method === "GET")
      return answerWouldBeDenials(searchParams);
    const check = /^\/([^/]+)\/permission-check$/u.exec(rest);
    if (collection === "tools" && check !== null && request.method === "GET")
      return checkTool(check[1]!, searchParams);
    const [, directoryType, directoryRest = ""] =
      /^\/api\/platform\/v1\/organization\/(users|teams|service-accounts)(\/.*)?$/u.exec(pathname) ?? [];
    if (directoryType !== undefined && request.method === "GET")
      return answerDirectory(directoryType, directoryRest, searchParams);
    if (collection === "catalog" && rest.startsWith("/virtual-servers"))
      return answerCatalog(request, rest.slice("/virtual-servers".length), searchParams);
    if (collection === "connection-authorizations" && rest === "" && request.method === "POST")
      return authorizeConnection(request);
    if (collection === "connections") {
      if (request.method === "GET" && rest === "") {
        return document({
          data: [...connections.values()].map(({ serverId, ...connection }) => ({
            ...(resource("connections", connection) as object),
            relationships: { server: { data: { type: "servers", id: serverId } } },
          })),
          links: { next: null, prev: null },
        });
      }
      const id = rest.slice(1);
      const connection = connections.get(id);
      if (connection === undefined) return failure(404, "not_found");
      if (request.method === "GET") {
        const { serverId, ...attributes } = connection;
        return document(
          {
            data: {
              ...(resource("connections", attributes) as object),
              relationships: { server: { data: { type: "servers", id: serverId } } },
            },
          },
          200,
          { etag: etagOf(`connection:${id}`) },
        );
      }
      if (request.method === "DELETE") {
        if (request.headers.get("if-match") !== etagOf(`connection:${id}`))
          return failure(412, "precondition_failed");
        connections.delete(id);
        return new Response(null, { status: 204 });
      }
    }
    if (collection === "templates" && request.method === "GET") {
      if (rest === "") return list("templates", fixtures.templates);
      const template = fixtures.templates.find((candidate) => `/${candidate.id}` === rest);
      return template === undefined
        ? failure(404, "not_found")
        : document({ data: resource("templates", template) });
    }
    return fallback(request);
  };
  return Object.assign(answer, {
    changeDefinition,
    actAs: (principalId: string) => {
      caller = principalId;
    },
    exports,
  });
}
