// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createMcpGatewayClient, moduleFetch } from "@fundusstack/mcp-gateway-sdk";
import {
  apiErrorOf,
  McpGatewayClientProvider,
  mcpGatewayQueryKey,
  useApproval,
  useApprovals,
  useAuditRecord,
  useAuditRecords,
  useCatalogVirtualServer,
  useCatalogVirtualServers,
  useClientSetup,
  useConnections,
  useDenialsOverview,
  useKillSwitch,
  useKillSwitches,
  useMcpGatewayClient,
  useMe,
  usePendingOverview,
  useSettingChanges,
  useSettings,
  useTour,
  useStoppedOverview,
  useUsageOverview,
  useServer,
  useServerCredentials,
  useServers,
  useRecommendedPermissions,
  useReidentification,
  useReidentifications,
  useServerTools,
  useTemplate,
  useTemplates,
  usePermission,
  usePermissions,
  useToolPermissionCheck,
  useVirtualServer,
  useVirtualServers,
  useWouldBeDenials,
  valueOrThrow,
} from "@fundusstack/mcp-gateway-sdk/react";

/** A `connections` resource object as the gateway answers it. */
const CONNECTION = {
  type: "connections",
  id: "0193a000-0000-7006-8000-000000000001",
  attributes: {
    serverName: "Wiki",
    status: "broken",
    connectedAt: "2026-12-02T08:00:00.000Z",
    lastUsedAt: "2026-12-02T09:00:00.000Z",
    scopes: null,
  },
  relationships: { server: { data: { type: "servers", id: "0193a000-0000-7001-8000-000000000001" } } },
};

/** Renders the hooks under a fresh query client and a client whose `fetch` is an in-memory gateway. */
function setup(
  principalId = "usr_1",
  answeredPrincipalId = principalId,
  answeredTenantId = "ten_A1",
): {
  wrapper: (props: { children: ReactNode }) => ReactNode;
  requests: URL[];
  queryClient: QueryClient;
} {
  const requests: URL[] = [];
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createMcpGatewayClient({
    tenantUrl: location.origin,
    transport: moduleFetch(async (request) => {
      const url = new URL(request.url);
      requests.push(url);
      if (url.pathname === "/api/mcp-gateway/v1/connections") {
        return Response.json({ data: [CONNECTION], links: { next: null, prev: null } });
      }
      return url.pathname === "/api/mcp-gateway/v1/me"
        ? Response.json({
            data: {
              type: "callers",
              id: answeredPrincipalId,
              attributes: { tenantId: answeredTenantId, principalType: "user", actingClientId: null },
            },
          })
        : new Response(null, { status: 404 });
    }),
  });
  const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(McpGatewayClientProvider, { client, tenantId: "ten_A1", principalId }, children),
    );
  return { wrapper, requests, queryClient };
}

describe("@fundusstack/mcp-gateway-sdk/react", () => {
  it("reads the caller", async () => {
    const { wrapper, requests } = setup();
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      id: "usr_1",
      tenantId: "ten_A1",
      principalType: "user",
      actingClientId: null,
    });
    expect(requests.map((url) => url.origin)).toEqual([location.origin]);
  });

  it("reads a page of the caller's connections", async () => {
    const { wrapper, requests } = setup();
    const { result } = renderHook(() => useConnections({ sort: "-connectedAt" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((connection) => connection.status)).toEqual(["broken"]);
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("-connectedAt");
  });

  it("keys every query by the tenant and the principal", async () => {
    const { wrapper, queryClient } = setup("usr_2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const key = mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_2" }, "me", "get");
    expect(key).toEqual(["fundus-mcp-gateway", "ten_A1", "usr_2", "me", "get"]);
    expect(queryClient.getQueryData(key)).toMatchObject({ id: "usr_2" });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("refuses an answer for another principal instead of caching it under the provider's key", async () => {
    const { wrapper, queryClient } = setup("usr_1", "usr_2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(apiErrorOf(result.current.error)).toMatchObject({ code: "unauthenticated", status: 401 });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("refuses an answer for another tenant instead of caching it under the provider's key", async () => {
    const { wrapper, queryClient } = setup("usr_1", "usr_1", "ten_B2");
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(apiErrorOf(result.current.error)).toMatchObject({ code: "unauthenticated", status: 401 });
    expect(
      queryClient.getQueryData(mcpGatewayQueryKey({ tenantId: "ten_A1", principalId: "usr_1" }, "me", "get")),
    ).toBeUndefined();
  });

  it("fails every query without a provider instead of throwing while it renders", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);
    const { result } = renderHook(() => useMe(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(apiErrorOf(result.current.error)).toMatchObject({ code: "internal" });
    expect(result.current.error?.message).toMatch(/McpGatewayClientProvider/u);
  });

  it("refuses a module client for another origin than the page's on every request", async () => {
    const client = createMcpGatewayClient({
      tenantUrl: "https://elsewhere.example",
      transport: moduleFetch(async () => new Response()),
    });

    const caller = await client.me.get();

    expect(caller.isOk ? undefined : caller.error.code).toBe("forbidden");
  });
});

describe("server hooks", () => {
  /** A `servers` resource object as the gateway answers it. */
  const SERVER = {
    type: "servers",
    id: "0193a000-0000-7001-8000-000000000001",
    attributes: {
      name: "Jira",
      description: "",
      url: "https://jira.example.com/mcp",
      prefix: "jira",
      owner: { type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      credentialMode: "oauth_per_person",
      status: "discovery_pending",
      discoveryNextStep: "connect_account",
      discoveredAt: null,
      template: { id: "jira-cloud", version: 2 },
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  };

  /** A `server-credentials` resource object as the gateway answers it. */
  const CREDENTIALS = {
    type: "server-credentials",
    id: "0193a000-0000-7001-8000-000000000001",
    attributes: {
      mode: "secret_reference",
      reference: "secret://mcp/JIRA_TOKEN",
      injection: "authorization_bearer",
      headerName: null,
      oauth: null,
      updatedAt: null,
    },
  };

  /** A `templates` resource object as the gateway answers it. */
  const TEMPLATE = {
    type: "templates",
    id: "jira-cloud",
    attributes: {
      version: 2,
      vendor: "Example Vendor",
      name: "Jira Cloud",
      description: { en: "Issues.", de: "Vorgänge." },
      checkedAt: "2026-12-01",
      transport: "streamable_http",
      url: { pattern: "https://jira.example.com/mcp", variables: [] },
      credentialMode: "none",
      oauth: null,
      suggestedPrefix: "jira",
      recommendedPermissions: [],
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the servers resource. */
  function serversSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.pathname === "/api/mcp-gateway/v1/servers") {
          return Response.json({ data: [SERVER], links: { next: null, prev: null } });
        }
        if (url.pathname.endsWith("/credentials")) {
          return Response.json({ data: CREDENTIALS }, { headers: { etag: '"c1"' } });
        }
        if (url.pathname.endsWith("/recommended-permissions")) {
          return Response.json({ data: [], links: {} }, { headers: { etag: '"r1"' } });
        }
        if (url.pathname === "/api/mcp-gateway/v1/templates") {
          return Response.json({ data: [TEMPLATE], links: {} });
        }
        if (url.pathname.startsWith("/api/mcp-gateway/v1/templates/")) {
          return Response.json({ data: TEMPLATE });
        }
        if (url.pathname.endsWith("/tools")) {
          return Response.json({
            data: [],
            links: { next: "/api/mcp-gateway/v1/servers/srv_1/tools?page%5Bafter%5D=next-page", prev: null },
          });
        }
        return Response.json({ data: SERVER }, { headers: { etag: '"v1"' } });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the servers with its filter", async () => {
    const { wrapper, requests } = serversSetup();
    const { result } = renderHook(() => useServers({ filter: { status: ["discovery_pending"] } }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((server) => server.discoveryNextStep)).toEqual(["connect_account"]);
    expect(requests[0]?.searchParams.get("filter[status]")).toBe("discovery_pending");
  });

  it("reads a page of the tools of a server with its cursor", async () => {
    const { wrapper, requests } = serversSetup();
    const { result } = renderHook(
      () => useServerTools("0193a000-0000-7001-8000-000000000001", { after: "this-page", sort: "name" }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({ items: [], after: "next-page" });
    expect(requests[0]?.pathname).toBe(
      "/api/mcp-gateway/v1/servers/0193a000-0000-7001-8000-000000000001/tools",
    );
    expect(requests[0]?.searchParams.get("page[after]")).toBe("this-page");
  });

  it("reads one server with its ETag", async () => {
    const { wrapper } = serversSetup();
    const { result } = renderHook(() => useServer("0193a000-0000-7001-8000-000000000001"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ prefix: "jira", etag: '"v1"' });
  });

  it("reads the credential configuration of a server with its ETag", async () => {
    const { wrapper, requests } = serversSetup();
    const { result } = renderHook(() => useServerCredentials("0193a000-0000-7001-8000-000000000001"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({
      mode: "secret_reference",
      injection: "authorization_bearer",
      etag: '"c1"',
    });
    expect(requests[0]?.pathname).toBe(
      "/api/mcp-gateway/v1/servers/0193a000-0000-7001-8000-000000000001/credentials",
    );
  });

  it("reads the catalog templates and one of them", async () => {
    const { wrapper, requests } = serversSetup();
    const list = renderHook(() => useTemplates(), { wrapper });
    const one = renderHook(() => useTemplate("jira-cloud"), { wrapper });

    await waitFor(() => expect(list.result.current.isSuccess && one.result.current.isSuccess).toBe(true));

    expect(list.result.current.data?.map((template) => template.id)).toEqual(["jira-cloud"]);
    expect(one.result.current.data?.name).toBe("Jira Cloud");
    expect(requests.map((url) => url.pathname)).toContain("/api/mcp-gateway/v1/templates/jira-cloud");
  });

  it("reads the recommended permissions of a server", async () => {
    const { wrapper, requests } = serversSetup();
    const { result } = renderHook(() => useRecommendedPermissions("0193a000-0000-7001-8000-000000000001"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({ items: [], etag: '"r1"' });
    expect(requests[0]?.pathname).toBe(
      "/api/mcp-gateway/v1/servers/0193a000-0000-7001-8000-000000000001/recommended-permissions",
    );
  });
});

describe("approval hooks", () => {
  /** An `approvals` resource object as the gateway answers it. */
  const APPROVAL = {
    type: "approvals",
    id: "0193a000-0000-7009-8000-000000000001",
    attributes: {
      subjectType: "servers",
      status: "pending",
      requester: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      author: null,
      reason: "The server was registered.",
      policy: { requiredApprovals: 1, separation: "none", decisionReason: "rejection" },
      snapshot: { url: "https://jira.example.com/mcp", credentialMode: "none", tools: [] },
      warnings: [],
      findings: [],
      decisions: [],
      createdAt: "2026-12-02T08:00:00.000Z",
      closedAt: null,
      closedBy: null,
      withdrawalReason: null,
    },
    relationships: { subject: { data: { type: "servers", id: "0193a000-0000-7001-8000-000000000001" } } },
  };

  /** Renders the hooks under a client whose `fetch` answers the approvals resource. */
  function approvalsSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.pathname === "/api/mcp-gateway/v1/approvals") {
          return Response.json({ data: [APPROVAL], links: { next: null, prev: null } });
        }
        return Response.json({ data: APPROVAL });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the open approvals", async () => {
    const { wrapper, requests } = approvalsSetup();
    const { result } = renderHook(() => useApprovals({ filter: { status: ["pending"] } }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((approval) => approval.subject.id)).toEqual([
      "0193a000-0000-7001-8000-000000000001",
    ]);
    expect(requests[0]?.searchParams.get("filter[status]")).toBe("pending");
  });

  it("reads one approval", async () => {
    const { wrapper, requests } = approvalsSetup();
    const { result } = renderHook(() => useApproval("0193a000-0000-7009-8000-000000000001"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ status: "pending", reason: "The server was registered." });
    expect(requests[0]?.pathname).toBe("/api/mcp-gateway/v1/approvals/0193a000-0000-7009-8000-000000000001");
  });
});

describe("re-identification hooks", () => {
  /** A `reidentifications` resource object as the gateway answers it. */
  const REIDENTIFICATION = {
    type: "reidentifications",
    id: "0193a000-0000-700a-8000-000000000001",
    attributes: {
      status: "requested",
      closeReason: null,
      pseudonym: "psn_01kbx2b7a0q9m4ngr5y8h3c6zt",
      reason: "Suspected data exfiltration through the ticket search.",
      requester: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      author: null,
      decision: null,
      createdAt: "2026-12-02T08:00:00.000Z",
      approvedAt: null,
      revealedAt: null,
      closedAt: null,
      expiresAt: "2026-12-09T08:00:00.000Z",
    },
    relationships: {
      auditRecords: { data: [{ type: "audit-records", id: "0193a000-0000-7008-8000-000000000001" }] },
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the reidentifications resource. */
  function reidentificationsSetup(): {
    wrapper: (props: { children: ReactNode }) => ReactNode;
    requests: URL[];
  } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.pathname === "/api/mcp-gateway/v1/reidentifications") {
          return Response.json({ data: [REIDENTIFICATION], links: { next: null, prev: null } });
        }
        return Response.json({ data: REIDENTIFICATION });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the requested re-identifications", async () => {
    const { wrapper, requests } = reidentificationsSetup();
    const { result } = renderHook(() => useReidentifications({ filter: { status: ["requested"] } }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((item) => item.auditRecordIds)).toEqual([
      ["0193a000-0000-7008-8000-000000000001"],
    ]);
    expect(requests[0]?.searchParams.get("filter[status]")).toBe("requested");
  });

  it("reads one re-identification", async () => {
    const { wrapper, requests } = reidentificationsSetup();
    const { result } = renderHook(() => useReidentification("0193a000-0000-700a-8000-000000000001"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ status: "requested", decision: null });
    expect(requests[0]?.pathname).toBe(
      "/api/mcp-gateway/v1/reidentifications/0193a000-0000-700a-8000-000000000001",
    );
  });
});

describe("permission hooks", () => {
  const PERMISSION_ID = "0193a000-0000-7004-8000-000000000001";
  const TOOL_ID = "0193a000-0000-7003-8000-000000000001";
  const USER_ID = "usr_01kbx2b7a0q9m4ngr5y8h3c6zu";

  /** A `permissions` resource object as the gateway answers it: a server grant to a team. */
  const PERMISSION = {
    type: "permissions",
    id: PERMISSION_ID,
    attributes: {
      access: "tools",
      subject: { type: "team", id: "tea_01kbx2b7a0q9m4ngr5y8h3c6zu", shouldIncludeSubteams: true },
      status: "active",
      createdAt: "2026-12-02T08:00:00.000Z",
    },
    relationships: {
      server: { data: { type: "servers", id: "0193a000-0000-7001-8000-000000000001" } },
      tool: { data: null },
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the permissions resource and the check. */
  function permissionsSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.pathname === "/api/mcp-gateway/v1/permissions") {
          return Response.json({ data: [PERMISSION], links: { next: null, prev: null } });
        }
        if (url.pathname.endsWith("/permission-check")) {
          return Response.json({
            data: {
              type: "tool-permission-checks",
              id: `${TOOL_ID}:${USER_ID}`,
              attributes: {
                subject: { type: "user", id: USER_ID },
                isAllowed: true,
                canCall: true,
                isGranted: true,
                isAvailable: true,
                isAdmitted: true,
              },
              relationships: { tool: { data: { type: "tools", id: TOOL_ID } } },
            },
          });
        }
        return Response.json({ data: PERMISSION }, { headers: { etag: '"v1"' } });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the grants with its filter", async () => {
    const { wrapper, requests } = permissionsSetup();
    const { result } = renderHook(() => usePermissions({ filter: { tool: [TOOL_ID] } }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((permission) => permission.toolId)).toEqual([null]);
    expect(requests[0]?.searchParams.get("filter[tool]")).toBe(TOOL_ID);
  });

  it("reads one grant with its ETag", async () => {
    const { wrapper } = permissionsSetup();
    const { result } = renderHook(() => usePermission(PERMISSION_ID), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ access: "tools", etag: '"v1"' });
  });

  it("checks whether a person may call a tool", async () => {
    const { wrapper, requests } = permissionsSetup();
    const { result } = renderHook(() => useToolPermissionCheck(TOOL_ID, { type: "user", id: USER_ID }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ toolId: TOOL_ID, isAllowed: true });
    expect(requests[0]?.searchParams.get("subjectId")).toBe(USER_ID);
  });
});

describe("kill switch hooks", () => {
  const KILL_SWITCH_ID = "0193a000-0000-7005-8000-000000000001";

  /** A `kill-switches` resource object as the gateway answers it: an active person kill switch. */
  const KILL_SWITCH = {
    type: "kill-switches",
    id: KILL_SWITCH_ID,
    attributes: {
      scope: "person",
      person: { type: "service_account", id: "sac_01kbx2b7a0q9m4ngr5y8h3c6zu" },
      reason: "Runaway agent",
      status: "active",
      triggeredAt: "2026-12-02T08:00:00.000Z",
      triggeredBy: { type: "user", id: "usr_01kbx2b7a0q9m4ngr5y8h3c6zv" },
      releaseReason: null,
      releasedAt: null,
      releasedBy: null,
    },
    relationships: { server: { data: null }, tool: { data: null } },
  };

  /** Renders the hooks under a client whose `fetch` answers the kill switches resource. */
  function killSwitchesSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        return url.pathname === "/api/mcp-gateway/v1/kill-switches"
          ? Response.json({ data: [KILL_SWITCH], links: { next: null, prev: null } })
          : Response.json({ data: KILL_SWITCH }, { headers: { etag: '"v1"' } });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the active kill switches", async () => {
    const { wrapper, requests } = killSwitchesSetup();
    const { result } = renderHook(() => useKillSwitches({ filter: { status: ["active", "releasing"] } }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((killSwitch) => killSwitch.scope)).toEqual(["person"]);
    expect(requests[0]?.searchParams.get("filter[status]")).toBe("active,releasing");
  });

  it("reads one kill switch with its ETag", async () => {
    const { wrapper } = killSwitchesSetup();
    const { result } = renderHook(() => useKillSwitch(KILL_SWITCH_ID), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ reason: "Runaway agent", etag: '"v1"' });
  });
});

describe("audit hooks", () => {
  const RECORD_ID = "0193a000-0000-7008-8000-000000000001";

  /** An `audit-records` resource object as the gateway answers it: an allowed call of a service account. */
  const RECORD = {
    type: "audit-records",
    id: RECORD_ID,
    attributes: {
      tenantId: "ten_A1",
      startedAt: "2026-12-02T08:00:00.000Z",
      finishedAt: "2026-12-02T08:00:00.040Z",
      principalType: "service_account",
      principal: "sac_01kbx2b7a0q9m4ngr5y8h3c6zt",
      client: null,
      method: "tools/call",
      itemType: "tool",
      exposedName: "jira__search",
      upstreamName: "search",
      definitionHash: "sha256:abc",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/tool#call",
      credentialKind: "none",
      outcome: "succeeded",
      errorCode: null,
      isUpstreamError: false,
      rounds: 1,
      inputRequests: [],
      durationMs: 40,
      upstreamDurationMs: 30,
      requestBytes: 120,
      responseBytes: 800,
      explanation: {
        rule: "granted",
        permission: "mcp_gateway/tool#call",
        summary: "Allowed: the caller holds mcp_gateway/tool#call on the item.",
        nextStep: null,
      },
    },
    relationships: {
      virtualServer: { data: { type: "virtual-servers", id: "0193a000-0000-7002-8000-000000000001" } },
      server: { data: { type: "servers", id: "0193a000-0000-7001-8000-000000000001" } },
      tool: { data: { type: "tools", id: "0193a000-0000-7003-8000-000000000001" } },
      prompt: { data: null },
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the audit records resource. */
  function auditSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        return url.pathname === "/api/mcp-gateway/v1/audit-records"
          ? Response.json({ data: [RECORD], links: { next: null, prev: null } })
          : Response.json({ data: RECORD });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the denied calls", async () => {
    const { wrapper, requests } = auditSetup();
    const { result } = renderHook(() => useAuditRecords({ filter: { decision: ["denied"] } }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((record) => record.principalType)).toEqual(["service_account"]);
    expect(requests[0]?.searchParams.get("filter[decision]")).toBe("denied");
  });

  it("reads one record with its explanation", async () => {
    const { wrapper } = auditSetup();
    const { result } = renderHook(() => useAuditRecord(RECORD_ID), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.explanation).toMatchObject({ rule: "granted", nextStep: null });
  });
});

describe("virtual server hooks", () => {
  /** A `virtual-servers` resource object as the gateway answers it. */
  const VIRTUAL_SERVER = {
    type: "virtual-servers",
    id: "0193a000-0000-7002-8000-000000000001",
    attributes: {
      name: "Support",
      slug: "support",
      description: "",
      tools: [],
      createdAt: "2026-12-02T08:00:00.000Z",
      updatedAt: "2026-12-02T08:00:00.000Z",
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the virtual servers resource. */
  function virtualServersSetup(): {
    wrapper: (props: { children: ReactNode }) => ReactNode;
    requests: URL[];
  } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        return url.pathname === "/api/mcp-gateway/v1/virtual-servers"
          ? Response.json({ data: [VIRTUAL_SERVER], links: { next: null, prev: null } })
          : Response.json({ data: VIRTUAL_SERVER }, { headers: { etag: '"v1"' } });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the virtual servers with its search", async () => {
    const { wrapper, requests } = virtualServersSetup();
    const { result } = renderHook(() => useVirtualServers({ filter: { search: "supp" } }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((virtualServer) => virtualServer.slug)).toEqual(["support"]);
    expect(requests[0]?.searchParams.get("filter[search]")).toBe("supp");
  });

  it("reads one virtual server with its ETag", async () => {
    const { wrapper } = virtualServersSetup();
    const { result } = renderHook(() => useVirtualServer("0193a000-0000-7002-8000-000000000001"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ slug: "support", etag: '"v1"' });
  });
});

describe("catalog hooks", () => {
  /** A `catalog-virtual-servers` resource object as the gateway answers it. */
  const CATALOG_VIRTUAL_SERVER = {
    type: "catalog-virtual-servers",
    id: "0193a000-0000-7002-8000-000000000001",
    attributes: {
      name: "Support",
      slug: "support",
      description: "",
      mcpPath: "/api/mcp-gateway/v1/mcp/support",
      tools: [],
    },
  };

  /** A `client-setups` resource object as the gateway answers it. */
  const MCP_URL = `${location.origin}/api/mcp-gateway/v1/mcp/support`;
  const HTTP = { type: "http", url: MCP_URL };
  const VSCODE_SERVER = JSON.stringify({ name: "support", ...HTTP });
  const CLIENT_SETUP = {
    type: "client-setups",
    id: "0193a000-0000-7002-8000-000000000001",
    attributes: {
      name: "Support",
      slug: "support",
      mcpUrl: MCP_URL,
      clients: {
        claude: {
          configPath: ".mcp.json",
          config: { mcpServers: { support: HTTP } },
          command: `claude mcp add --transport http support '${MCP_URL}'`,
          installUrl: null,
        },
        cursor: {
          configPath: "~/.cursor/mcp.json",
          config: { mcpServers: { support: { url: MCP_URL } } },
          command: null,
          installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?name=support&config=${encodeURIComponent(
            btoa(JSON.stringify({ url: MCP_URL })),
          )}`,
        },
        vscode: {
          configPath: ".vscode/mcp.json",
          config: { servers: { support: HTTP } },
          command: `code --add-mcp '${VSCODE_SERVER}'`,
          installUrl: `vscode:mcp/install?${encodeURIComponent(VSCODE_SERVER)}`,
        },
        generic: {
          configPath: null,
          config: { mcpServers: { support: HTTP } },
          command: null,
          installUrl: null,
        },
      },
    },
  };

  /** Renders the hooks under a client whose `fetch` answers the catalog resource. */
  function catalogSetup(): {
    wrapper: (props: { children: ReactNode }) => ReactNode;
    requests: URL[];
  } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        if (url.pathname.endsWith("/client-setup")) return Response.json({ data: CLIENT_SETUP });
        return url.pathname === "/api/mcp-gateway/v1/catalog/virtual-servers"
          ? Response.json({ data: [CATALOG_VIRTUAL_SERVER], links: { next: null, prev: null } })
          : Response.json({ data: CATALOG_VIRTUAL_SERVER });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads a page of the catalog with what the caller can use", async () => {
    const { wrapper, requests } = catalogSetup();
    const { result } = renderHook(() => useCatalogVirtualServers({ filter: { isUsable: "true" } }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items.map((virtualServer) => virtualServer.slug)).toEqual(["support"]);
    expect(requests[0]?.searchParams.get("filter[isUsable]")).toBe("true");
  });

  it("reads one virtual server of the catalog", async () => {
    const { wrapper } = catalogSetup();
    const { result } = renderHook(() => useCatalogVirtualServer("0193a000-0000-7002-8000-000000000001"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ slug: "support" });
  });

  it("reads the client setup of a virtual server", async () => {
    const { wrapper } = catalogSetup();
    const { result } = renderHook(() => useClientSetup("0193a000-0000-7002-8000-000000000001"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.mcpUrl).toBe(`${location.origin}/api/mcp-gateway/v1/mcp/support`);
  });
});

describe("overview hooks", () => {
  /** The attributes the in-memory gateway answers for each overview. */
  const ATTRIBUTES: Readonly<Record<string, Record<string, unknown>>> = {
    denials: {
      from: "2026-11-25T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      calls: 3,
      people: 1,
      tools: 0,
      servers: 0,
      byReason: [{ reason: "invalid_request", calls: 3, people: 1 }],
      byServer: [],
      byTool: [],
      hasMoreServers: false,
      hasMoreTools: false,
    },
    usage: {
      from: "2026-11-25T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
      calls: 0,
      people: 0,
      denied: 0,
      observed: 0,
      servers: 0,
      virtualServers: 0,
      byServer: [],
      byVirtualServer: [],
      hasMoreServers: false,
      hasMoreVirtualServers: false,
    },
    pending: {
      approvals: null,
      reidentifications: { count: 1, oldestCreatedAt: "2026-12-01T08:00:00.000Z" },
    },
    stopped: { killSwitches: null, blockedServers: null },
  };

  /** Renders the hooks under a client whose `fetch` answers the overview. */
  function overviewSetup(): { wrapper: (props: { children: ReactNode }) => ReactNode; requests: URL[] } {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        const url = new URL(request.url);
        requests.push(url);
        const part = url.pathname.split("/").at(-1) ?? "";
        return Response.json({
          data: { type: `${part}-overviews`, id: "ten_A1", attributes: ATTRIBUTES[part] },
        });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    return { wrapper, requests };
  }

  it("reads the denials and the usage of a range", async () => {
    const { wrapper, requests } = overviewSetup();
    const range = { from: "2026-11-25T00:00:00.000Z" };
    const denials = renderHook(() => useDenialsOverview(range), { wrapper });
    const usage = renderHook(() => useUsageOverview(range), { wrapper });

    await waitFor(() =>
      expect(denials.result.current.isSuccess && usage.result.current.isSuccess).toBe(true),
    );

    expect(denials.result.current.data?.byReason).toEqual([
      { reason: "invalid_request", calls: 3, people: 1 },
    ]);
    expect(usage.result.current.data?.calls).toBe(0);
    expect(requests.map((url) => url.searchParams.get("filter[from]"))).toEqual([range.from, range.from]);
  });

  it("reads what waits and what is stopped", async () => {
    const { wrapper } = overviewSetup();
    const pending = renderHook(() => usePendingOverview(), { wrapper });
    const stopped = renderHook(() => useStoppedOverview(), { wrapper });

    await waitFor(() =>
      expect(pending.result.current.isSuccess && stopped.result.current.isSuccess).toBe(true),
    );

    expect(pending.result.current.data?.reidentifications?.count).toBe(1);
    expect(stopped.result.current.data).toEqual({ killSwitches: null, blockedServers: null });
  });

  it("counts the would-be denials of a range", async () => {
    const requests: URL[] = [];
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) => {
        requests.push(new URL(request.url));
        return Response.json({
          data: [],
          meta: {
            from: "2026-11-25T00:00:00.000Z",
            to: "2026-12-02T00:00:00.000Z",
            groupBy: "server",
            calls: 0,
            people: 0,
            tools: 0,
            servers: 0,
            hasMoreGroups: false,
          },
        });
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    const { result } = renderHook(() => useWouldBeDenials({ groupBy: "server" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toMatchObject({ calls: 0, groups: [], hasMoreGroups: false });
    expect(requests.map((url) => url.pathname)).toEqual(["/api/mcp-gateway/v1/would-be-denials"]);
  });
});

describe("useMcpGatewayClient", () => {
  it("gives the provider's client, tenant and principal", () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useMcpGatewayClient(), { wrapper });

    expect(result.current).toMatchObject({ tenantId: "ten_A1", principalId: "usr_1" });
  });

  it("fails every call with internal without a provider", async () => {
    const { result } = renderHook(() => useMcpGatewayClient());

    const caller = await result.current.client.me.get();

    expect(caller).toMatchObject({ isOk: false, error: { code: "internal" } });
  });
});

describe("valueOrThrow", () => {
  it("gives the value of a success and throws a failure for apiErrorOf to read back", async () => {
    const { result } = renderHook(() => useMcpGatewayClient());
    const failure = await result.current.client.me.get();

    expect(valueOrThrow({ isOk: true, value: 1 })).toBe(1);
    const thrown = ((): unknown => {
      try {
        return valueOrThrow(failure);
      } catch (error) {
        return error;
      }
    })();
    expect(thrown).toBeInstanceOf(Error);
    expect(apiErrorOf(thrown)).toMatchObject({ code: "internal" });
  });
});

describe("settings hooks", () => {
  it("read the settings and their changes", async () => {
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async (request) =>
        new URL(request.url).pathname.endsWith("/settings")
          ? Response.json(
              {
                data: { type: "settings", id: "ten_A1", attributes: { isSecondApproverRequired: true } },
                meta: { serverApprovers: "several" },
              },
              { headers: { etag: '"v1"' } },
            )
          : Response.json({ data: [], links: { next: null, prev: null } }),
      ),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    const settings = renderHook(() => useSettings(), { wrapper });
    const changes = renderHook(() => useSettingChanges(), { wrapper });

    await waitFor(() =>
      expect(settings.result.current.isSuccess && changes.result.current.isSuccess).toBe(true),
    );

    expect(settings.result.current.data).toMatchObject({
      isSecondApproverRequired: true,
      serverApprovers: "several",
    });
    expect(changes.result.current.data?.items).toEqual([]);
  });
});

describe("useTour", () => {
  it("reads how far the caller got in the guided tour", async () => {
    const client = createMcpGatewayClient({
      tenantUrl: location.origin,
      transport: moduleFetch(async () =>
        Response.json(
          {
            data: {
              type: "tours",
              id: "usr_1",
              attributes: { status: "left", focus: "security", step: "observed", call: "none" },
            },
          },
          { headers: { etag: '"v1"' } },
        ),
      ),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          McpGatewayClientProvider,
          { client, tenantId: "ten_A1", principalId: "usr_1" },
          children,
        ),
      );
    const tour = renderHook(() => useTour(), { wrapper });

    await waitFor(() => expect(tour.result.current.isSuccess).toBe(true));

    expect(tour.result.current.data).toMatchObject({ status: "left", step: "observed", etag: '"v1"' });
  });
});
