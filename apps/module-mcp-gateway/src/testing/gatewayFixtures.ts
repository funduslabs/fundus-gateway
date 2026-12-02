import type { Server, Tool, VirtualServer } from "@funduslabs/mcp-gateway-sdk";

/** An id as `createId` makes it, from a prefix and a number: `fixtureId("srv", 1)` → `srv_00…01`. */
export function fixtureId(prefix: string, number: number): string {
  return `${prefix}_${String(number).padStart(26, "0")}`;
}

/** A tool of a server, with the server it belongs to. */
type FixtureTool = Tool & { readonly serverId: string };

/** What the fake gateway of the tests and stories holds. */
export interface GatewayFixtures {
  readonly servers: readonly Server[];
  readonly tools: readonly FixtureTool[];
  readonly virtualServers: readonly VirtualServer[];
}

const createdAt = "2026-11-02T09:00:00.000Z";

/** A server with the attributes the gateway answers. */
function server(number: number, name: string, prefix: string, status: Server["status"]): Server {
  return {
    id: fixtureId("srv", number),
    name,
    description: "",
    url: `https://${prefix}.example.com/mcp`,
    prefix,
    owner: { type: "team", id: fixtureId("tea", 1) },
    credentialMode: "none",
    status,
    discoveryNextStep: null,
    discoveredAt: createdAt,
    template: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** A tool of `server`, exposed as `<prefix>__<name>`, with its definition approved unless `status` says otherwise. */
function tool(
  number: number,
  of: Server,
  name: string,
  description: string,
  status: Tool["status"] = "approved",
): FixtureTool {
  const definitionHash = String(number).padStart(64, "0");
  return {
    id: fixtureId("tol", number),
    serverId: of.id,
    name,
    exposedName: `${of.prefix}__${name}`,
    title: null,
    description,
    inputSchema: { type: "object" },
    outputSchema: null,
    annotations: null,
    status,
    definitionHash,
    approvedDefinitionHash: status === "pending_approval" ? null : "f".repeat(64),
    approvedAt: status === "pending_approval" ? null : createdAt,
    createdAt,
    updatedAt: createdAt,
  };
}

const jira = server(1, "Jira", "jira", "approved");
const confluence = server(2, "Confluence", "confluence", "approved");
const crm = server(3, "Legacy CRM", "crm", "blocked");
const tickets = server(4, "Ticket archive", "tickets", "pending_approval");

const tools = [
  tool(1, jira, "search_issues", "Search issues with JQL."),
  tool(2, jira, "get_issue", "Read one issue with its comments."),
  tool(3, jira, "create_issue", "Create an issue in a project."),
  tool(4, confluence, "search_pages", "Search pages by text."),
  tool(5, confluence, "get_page", "Read one page."),
  tool(6, crm, "find_customer", "Find a customer record."),
  tool(7, tickets, "list_tickets", "List archived tickets."),
  tool(8, confluence, "update_page", "Change a page.", "changed"),
] as const;

/** The selection entry of a tool in a virtual server. */
function selected(selectedTool: FixtureTool, available: boolean): VirtualServer["tools"][number] {
  return {
    toolId: selectedTool.id,
    serverId: selectedTool.serverId,
    name: selectedTool.name,
    exposedName: selectedTool.exposedName,
    available,
  };
}

/**
 * A tenant with two approved servers (Jira, Confluence), a blocked one and
 * one waiting for approval, and a virtual server that still selects a tool
 * of the blocked server and one whose changed definition awaits re-approval.
 */
export const gatewayFixtures: GatewayFixtures = {
  servers: [jira, confluence, crm, tickets],
  tools,
  virtualServers: [
    {
      id: fixtureId("vsr", 1),
      name: "Support desk",
      slug: "support-desk",
      description: "Issues, pages and customer records for the support team.",
      tools: [
        selected(tools[0], true),
        selected(tools[1], true),
        selected(tools[3], true),
        selected(tools[5], false),
        selected(tools[7], true),
      ],
      createdAt,
      updatedAt: "2026-11-20T14:30:00.000Z",
    },
    {
      id: fixtureId("vsr", 2),
      name: "Engineering",
      slug: "engineering",
      description: "",
      tools: [selected(tools[2], true)],
      createdAt,
      updatedAt: "2026-11-25T08:15:00.000Z",
    },
  ],
};

/** The same tenant without any virtual server yet. */
export const gatewayFixturesWithoutVirtualServers: GatewayFixtures = {
  ...gatewayFixtures,
  virtualServers: [],
};
