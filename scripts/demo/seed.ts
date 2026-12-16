/**
 * @file The seed of the local demo (`.docs/demo.md`): a fresh bundle filled with
 * a tenant and everything the console shows, through the platform's and
 * the gateway's APIs only, as the people of the demo would do it. Nothing
 * is written to a database. `up.sh` runs it once, on a fresh bundle;
 * it ends with `deploy/demo/.generated/summary.txt`.
 *
 * People (all `@example.com`, codes in Mailpit): the operator, the owner
 * Olivia, the administrator Sam (registers servers, cannot approve them),
 * and two people who use tools: Maria (sales) and Jonas (support), both in
 * the team "Customer Support".
 */
import { writeFileSync } from "node:fs";
import {
  connectClient,
  CookieJar,
  environment,
  expectStatus,
  sendRequest,
} from "@fundusstack/mcp-gateway-installation";
import { changedUpdateContact, demoServers } from "./demoServers.ts";
import {
  api,
  type CallOutcome,
  expectApi,
  listAll,
  mcpClient,
  patch,
  readMail,
  type Resource,
  signIn,
  skipMails,
  waitFor,
} from "./demoApi.ts";

const PLATFORM = "/api/platform/v1";
const GATEWAY = "/api/mcp-gateway/v1";
const OPERATOR = environment.operatorEmail;
const OWNER = environment.ownerEmail;
const SAM = "sam.schneider@example.com";
const MARIA = "maria.keller@example.com";
const JONAS = "jonas.weber@example.com";
/** The stub control port of `deploy/demo/compose.yaml`. */
const STUB_CONTROL = process.env["DEMO_STUB_CONTROL_URL"] ?? "http://127.0.0.1:4101";
/** The webhook receiver's deliveries, as this script reads them. */
const WEBHOOK_INBOX = process.env["DEMO_WEBHOOK_INBOX_URL"] ?? "http://127.0.0.1:4100/deliveries";
/** The stub authorization server of the OAuth target. */
const OAUTH_TARGET = "http://127.0.0.1:4202";

const step = (text: string): void => console.log(`==> ${text}`);

// 1. The operator creates the tenant; its owner accepts and acquires the gateway.
step(`The operator ${OPERATOR} creates the tenant`);
const operator = await signIn(OPERATOR, "operator");
await skipMails(OWNER);
const tenant = await expectApi(operator, "POST", `${PLATFORM}/tenants`, 201, "Creating the tenant", {
  data: { type: "tenants", attributes: { name: "Example Corp", slug: "example", ownerEmail: OWNER } },
});

step(`The owner ${OWNER} accepts the invitation and acquires the MCP Gateway`);
const token = /#token=([A-Za-z0-9_-]+)/u.exec(await readMail(OWNER, "invited"))?.[1];
if (token === undefined) throw new Error("The invitation holds no token.");
const owner = new CookieJar();
const accepted = await sendRequest({
  method: "POST",
  url: `${environment.baseUrl}${PLATFORM}/auth/invitations/accept`,
  headers: { accept: "application/vnd.api+json", "content-type": "application/json" },
  body: JSON.stringify({ token, displayName: "Olivia Owner" }),
  jar: owner,
});
if (accepted.status >= 300)
  throw new Error(`Accepting the invitation answered ${accepted.status}: ${accepted.text}`);
const ownerId = (await expectApi(owner, "GET", `${PLATFORM}/auth/me`, 200, "The owner's identity")).id;
await expectApi(owner, "POST", `${PLATFORM}/organization/licenses`, 201, "Acquiring the MCP Gateway", {
  data: { type: "licenses", relationships: { product: { data: { type: "products", id: "mcp-gateway" } } } },
});
await waitFor("the gateway to serve the tenant", 120, async () =>
  (await api(owner, "GET", `${GATEWAY}/me`)).status === 200 ? true : undefined,
);

step("The owner subscribes the tenant's webhook to mcp_gateway.*");
await expectApi(owner, "POST", `${PLATFORM}/webhook/subscriptions`, 201, "Subscribing the webhook", {
  data: {
    type: "webhook-subscriptions",
    attributes: {
      url: "http://webhook-receiver:4100/webhook",
      description: "SIEM forwarder (demo receiver)",
      eventTypes: ["mcp_gateway.*"],
    },
  },
});

// 2. Roles, a team and the people.
step("The owner creates the roles, the team Customer Support and the people");
const permissionIds = new Set(
  (await listAll(owner, `${PLATFORM}/organization/permissions?page[size]=100`)).map(({ id }) => id),
);
// fundus-platform 0.2 names the gateway's permissions `mcp_gateway.<name>`, later ones `mcp-gateway.<name>`.
const permissions = (names: readonly string[]) => ({
  data: names.map((name) => {
    const id = [name, name.replace(/^mcp-gateway\./u, "mcp_gateway.")].find((candidate) =>
      permissionIds.has(candidate),
    );
    if (id === undefined) throw new Error(`The platform has no permission ${name}.`);
    return { type: "permissions", id };
  }),
});
const adminRole = await expectApi(
  owner,
  "POST",
  `${PLATFORM}/organization/roles`,
  201,
  "The administrator role",
  {
    data: {
      type: "roles",
      attributes: {
        name: "Gateway administrator",
        description:
          "Registers MCP servers, bundles and grants tools, stops tools and reads the audit log. Does not approve servers.",
      },
      relationships: {
        permissions: permissions([
          "mcp-gateway.use",
          "mcp-gateway.manage_servers",
          "mcp-gateway.use_kill_switch",
          "mcp-gateway.read_audit",
          "mcp-gateway.reidentify_audit",
        ]),
      },
    },
  },
);
const userRole = await expectApi(owner, "POST", `${PLATFORM}/organization/roles`, 201, "The user role", {
  data: {
    type: "roles",
    attributes: {
      name: "Gateway user",
      description: "Uses the tools granted to them through an MCP client.",
    },
    relationships: { permissions: permissions(["mcp-gateway.use"]) },
  },
});
const team = await expectApi(owner, "POST", `${PLATFORM}/organization/teams`, 201, "The team", {
  data: {
    type: "teams",
    attributes: { name: "Customer Support", description: "First-level support and account care." },
  },
});
const createUser = async (email: string, displayName: string, roleId: string, teams: readonly string[]) =>
  (
    await expectApi(owner, "POST", `${PLATFORM}/organization/users`, 201, `Creating ${email}`, {
      data: {
        type: "users",
        attributes: { email, displayName, locale: "en" },
        relationships: {
          roles: { data: [{ type: "roles", id: roleId }] },
          teams: { data: teams.map((id) => ({ type: "teams", id })) },
        },
      },
    })
  ).id;
const samId = await createUser(SAM, "Sam Schneider", adminRole.id, []);
const mariaId = await createUser(MARIA, "Maria Keller", userRole.id, [team.id]);
await createUser(JONAS, "Jonas Weber", userRole.id, [team.id]);

// 3. Servers in every state.
step("The owner provisions the gateway");
await expectApi(owner, "POST", `${GATEWAY}/gateway`, 201, "Provisioning the gateway", {});
const sam = await signIn(SAM);

const register = async (jar: CookieJar, what: string, attributes: Record<string, unknown>, by = ownerId) =>
  expectApi(jar, "POST", `${GATEWAY}/servers`, 201, `Registering ${what}`, {
    data: { type: "servers", attributes: { ...attributes, owner: { type: "user", id: by } } },
  });

step("Sam registers the CRM and the finance ledger: both wait for an approver");
const crm = await register(
  sam,
  "the CRM",
  {
    name: "CRM",
    description: "Customer accounts, contacts and opportunities.",
    url: "http://crm.stub.test:4001/mcp",
    prefix: "crm",
    credentialMode: "none",
  },
  samId,
);
await register(
  sam,
  "the finance ledger",
  {
    name: "Finance ledger",
    description: "Invoices and payments. Requested by Finance for month-end questions.",
    url: "http://finance.stub.test:4002/mcp",
    prefix: "finance",
    credentialMode: "none",
  },
  samId,
);

/** Approves the pending approval request of a server. */
const approveServer = async (server: Resource, reason: string): Promise<void> => {
  const approval = await waitFor(
    `the approval request of ${String(server.attributes["name"])}`,
    60,
    async () =>
      (await listAll(owner, `${GATEWAY}/approvals?filter[status]=pending&filter[subjectType]=servers`)).find(
        (candidate) =>
          (candidate.relationships?.["subject"]?.data as { id: string } | undefined)?.id === server.id,
      ),
  );
  await expectApi(owner, "POST", `${GATEWAY}/approvals/${approval.id}/approve`, 200, "Approving a server", {
    meta: { reason },
  });
};
step("The owner approves the CRM");
await approveServer(crm, "Reviewed with Sales: read and write tools, no deletion.");

step("The owner registers the HR directory and blocks it");
const hr = await register(owner, "the HR directory", {
  name: "HR directory",
  description: "Employees, org chart and salary bands.",
  url: "http://hr.stub.test:4003/mcp",
  prefix: "hr",
  credentialMode: "none",
});
await patch(
  owner,
  `${GATEWAY}/servers/${hr.id}`,
  "servers",
  { status: "blocked", reason: "Salary data stays out of AI assistants until the works council agrees." },
  "Blocking the HR directory",
);

step("The owner registers ServiceNow, Microsoft 365 and Jira from the catalog templates");
const servicenow = await register(owner, "ServiceNow", {
  template: { id: "servicenow-demo", variables: { instance: "demo" } },
});
const m365 = await register(owner, "Microsoft 365", { template: { id: "microsoft-365-demo" } });
const jira = await register(owner, "Jira and Confluence", { template: { id: "atlassian-rovo-demo" } });

step("The owner puts ServiceNow in observe mode");
await patch(owner, `${GATEWAY}/servers/${servicenow.id}`, "servers", { observed: true }, "Observe mode");

// 4. Connections to the OAuth target: the owner's lets the gateway discover Jira's tools.
const connect = async (jar: CookieJar, who: string, account: string): Promise<void> => {
  step(`${who} connects a Jira and Confluence account`);
  const authorization = await expectApi(
    jar,
    "POST",
    `${GATEWAY}/connection-authorizations`,
    201,
    `${who}'s authorization`,
    {
      data: { type: "connection-authorizations", attributes: { serverId: jira.id } },
    },
  );
  const authorizationUrl = new URL(String(authorization.attributes["authorizationUrl"]));
  if (authorizationUrl.origin !== OAUTH_TARGET)
    throw new Error(`The authorization goes to ${authorizationUrl.origin}.`);
  const consent = new URLSearchParams(authorizationUrl.searchParams);
  consent.set("account", account);
  consent.set("decision", "approve");
  const consented = await fetch(`${OAUTH_TARGET}/authorize`, {
    method: "POST",
    body: consent,
    redirect: "manual",
  });
  const callback = new URL(consented.headers.get("location") ?? "");
  if (callback.origin !== environment.baseUrl)
    throw new Error(`The target sent the browser to ${callback.origin}.`);
  const completed = await sendRequest({ url: callback.href, jar });
  if (completed.status !== 302 && completed.status !== 303) {
    throw new Error(
      `The connection's callback answered ${completed.status}: ${completed.text.slice(0, 500)}`,
    );
  }
  const back = new URL(completed.headers["location"] ?? "", environment.baseUrl);
  if (back.searchParams.has("error")) throw new Error(`The connection failed: ${back.search}`);
};
await connect(owner, "The owner", "olivia.owner");
// Discovered with the owner's account, its tools wait for an approver.
await approveServer(jira, "Read and comment only for now; writes go to the team that owns the SUP project.");

// 5. Tools, virtual servers and grants.
const toolsOf = async (server: Resource): Promise<Map<string, Resource>> =>
  new Map(
    (await listAll(owner, `${GATEWAY}/servers/${server.id}/tools?page[size]=100`)).map((tool) => [
      String(tool.attributes["name"]),
      tool,
    ]),
  );
const tools = {
  crm: await toolsOf(crm),
  servicenow: await toolsOf(servicenow),
  m365: await toolsOf(m365),
  jira: await toolsOf(jira),
};
const pick = (from: Map<string, Resource>, names: readonly string[]) =>
  names.map((name) => {
    const tool = from.get(name);
    if (tool === undefined) throw new Error(`No tool ${name}.`);
    return tool;
  });

step("Sam bundles the tools in the virtual servers Sales assistant and Service desk");
const salesTools = [
  ...pick(tools.crm, [
    "search_accounts",
    "get_account",
    "list_opportunities",
    "create_opportunity",
    "update_contact",
    "export_contacts",
  ]),
  ...pick(tools.m365, ["ask", "fetch", "retrieve", "create_entity", "do_action"]),
  ...pick(tools.jira, ["searchJiraIssuesUsingJql", "getJiraIssue"]),
];
const deskTools = [
  ...pick(tools.servicenow, [
    "lookup_incident_records",
    "incident_summarization",
    "lookup_case_records",
    "case_summarization",
  ]),
  ...pick(tools.jira, [
    "searchJiraIssuesUsingJql",
    "getJiraIssue",
    "listJiraIssueComments",
    "addOrEditJiraIssueComment",
    "searchConfluence",
    "getConfluenceContent",
  ]),
  ...pick(tools.crm, ["search_accounts", "get_account"]),
  ...pick(tools.m365, ["ask", "create_entity"]),
];
const virtualServer = async (
  name: string,
  slug: string,
  description: string,
  selected: readonly Resource[],
) =>
  expectApi(sam, "POST", `${GATEWAY}/virtual-servers`, 201, `The virtual server ${slug}`, {
    data: {
      type: "virtual-servers",
      attributes: { name, slug, description, tools: selected.map(({ id }) => ({ toolId: id })) },
    },
  });
const sales = await virtualServer(
  "Sales assistant",
  "sales-assistant",
  "Accounts, pipeline, mail and calendar for the sales team.",
  salesTools,
);
const desk = await virtualServer(
  "Service desk",
  "service-desk",
  "Incidents, cases, Jira and the knowledge base for support.",
  deskTools,
);

step("Sam grants tools to Maria and the team; the owner applies template recommendations");
const grant = async (subject: Record<string, unknown>, tool: Resource) =>
  expectApi(
    sam,
    "POST",
    `${GATEWAY}/permissions`,
    201,
    `Granting ${String(tool.attributes["exposedName"])}`,
    {
      data: {
        type: "permissions",
        attributes: { access: "tools", subject },
        relationships: { tool: { data: { type: "tools", id: tool.id } } },
      },
    },
  );
for (const tool of pick(tools.crm, [
  "search_accounts",
  "get_account",
  "list_opportunities",
  "update_contact",
  "export_contacts",
])) {
  await grant({ type: "user", id: mariaId }, tool);
}
for (const tool of pick(tools.crm, ["search_accounts", "get_account"])) {
  await grant({ type: "team", id: team.id }, tool);
}
// Applying confirms the recommendations as listed: `If-Match` is the list's ETag.
const applyRecommendations = async (
  server: Resource,
  recommendation: string,
  grantees: readonly Record<string, unknown>[],
) => {
  const path = `${GATEWAY}/servers/${server.id}`;
  const listed = await api(owner, "GET", `${path}/recommended-permissions`);
  expectStatus(listed, 200, "The recommendations");
  const applied = await sendRequest({
    method: "POST",
    url: `${environment.baseUrl}${path}/apply-recommended-permissions`,
    headers: {
      accept: "application/vnd.api+json",
      "content-type": "application/vnd.api+json",
      "if-match": listed.headers["etag"] ?? "",
    },
    body: JSON.stringify({
      data: {
        type: "recommended-permission-applications",
        attributes: { grants: [{ recommendation, grantees }] },
      },
    }),
    jar: owner,
  });
  if (applied.status >= 300) {
    throw new Error(
      `Applying ${recommendation} of ${String(server.attributes["name"])} answered ${applied.status}: ${applied.text}`,
    );
  }
};
const teamGrantee = { type: "team", id: team.id };
await applyRecommendations(m365, "read", [teamGrantee, { type: "user", id: mariaId }]);
await applyRecommendations(jira, "read", [teamGrantee]);
await applyRecommendations(servicenow, "incidents", [teamGrantee]);

// 6. People connect their MCP clients and use the tools.
step("Jonas connects his Jira account");
const jonas = await signIn(JONAS);
await connect(jonas, "Jonas", "jonas.weber");
const maria = await signIn(MARIA);

const mcpUrlOf = (slug: string) => `${environment.baseUrl}/api/mcp-gateway/v1/mcp/${slug}`;
const clientFor = async (browser: CookieJar, slug: string, clientName: string) => {
  const client = await connectClient(mcpUrlOf(slug), browser, clientName);
  return mcpClient(mcpUrlOf(slug), await client.accessToken(), clientName);
};
step("Maria connects Claude, Jonas Cursor and Sam VS Code");
const mariaClaude = await clientFor(maria, "sales-assistant", "Claude");
const jonasCursor = await clientFor(jonas, "service-desk", "Cursor");
const samCode = await clientFor(sam, "service-desk", "VS Code");

/** What one person asks in a round of work, by exposed name: a tool and its arguments. */
type Call = readonly [string, Record<string, unknown>];
const outcomes = new Map<string, number>();
const run = async (client: ReturnType<typeof mcpClient>, calls: readonly Call[]): Promise<void> => {
  for (const [tool, args] of calls) {
    const outcome: CallOutcome = await client.call(tool, args);
    outcomes.set(outcome.result, (outcomes.get(outcome.result) ?? 0) + 1);
  }
};
const accounts = [
  "Blue Harbor Logistics",
  "Alpine Dental Group",
  "Fernweh Travel",
  "Nordlicht Solar",
  "Kranich Bakeries",
];
const mariaRound = (index: number): Call[] => {
  const account = accounts[index % accounts.length] ?? "Blue Harbor Logistics";
  const id = `A-${String(1000 + index)}`;
  return [
    ["crm__search_accounts", { query: account }],
    ["crm__get_account", { accountId: id }],
    ["crm__list_opportunities", { accountId: id }],
    ["m365__ask", { question: `When did I last meet ${account}?` }],
    ...(index % 3 === 0 ? ([["m365__fetch", { path: "/me/messages?$search=renewal" }]] as Call[]) : []),
    ...(index % 4 === 0
      ? ([["crm__create_opportunity", { accountId: id, name: "Renewal 2027", amount: "48000" }]] as Call[])
      : []),
    ...(index % 5 === 0
      ? ([["crm__update_contact", { contactId: "C-20431", phone: "+49 40 1234567" }]] as Call[])
      : []),
    ...(index % 6 === 0
      ? ([["jira__searchJiraIssuesUsingJql", { jql: `text ~ "${account}"` }]] as Call[])
      : []),
    ...(index % 7 === 0 ? ([["crm__export_contacts", { segment: "DACH key accounts" }]] as Call[]) : []),
  ];
};
const incidents = ["INC0012044", "INC0012051", "INC0012063", "INC0012070"];
const jonasRound = (index: number): Call[] => {
  const incident = incidents[index % incidents.length] ?? "INC0012044";
  return [
    ["servicenow__lookup_incident_records", { query: "VPN Hamburg" }],
    ["servicenow__incident_summarization", { number: incident }],
    ["jira__searchJiraIssuesUsingJql", { jql: "project = SUP AND status != Done" }],
    ["jira__getJiraIssue", { issueKey: `SUP-${String(300 + index)}` }],
    ...(index % 2 === 0 ? ([["jira__searchConfluence", { query: "VPN gateway runbook" }]] as Call[]) : []),
    ...(index % 3 === 0 ? ([["servicenow__lookup_case_records", { query: "refund" }]] as Call[]) : []),
    ...(index % 4 === 0 ? ([["servicenow__case_summarization", { number: "CS0004410" }]] as Call[]) : []),
    ...(index % 4 === 1 ? ([["crm__search_accounts", { query: "Fernweh" }]] as Call[]) : []),
    ...(index % 5 === 0
      ? ([
          [
            "jira__addOrEditJiraIssueComment",
            { issueKey: "SUP-311", comment: "Customer confirms the drops." },
          ],
        ] as Call[])
      : []),
    ...(index % 6 === 0 ? ([["m365__create_entity", { path: "/me/events", body: "{}" }]] as Call[]) : []),
    ...(index % 3 === 1
      ? ([["m365__ask", { question: "Summarise the last mails about the VPN outage." }]] as Call[])
      : []),
  ];
};
const samRound: Call[] = [
  ["servicenow__lookup_incident_records", { query: "printer" }],
  ["crm__search_accounts", { query: "Nordlicht" }],
  ["jira__getJiraIssue", { issueKey: "SUP-311" }],
];

step("The people work: about two hundred calls");
for (let index = 0; index < 18; index += 1) {
  await run(mariaClaude, mariaRound(index));
  await run(jonasCursor, jonasRound(index));
  if (index % 6 === 0) await run(samCode, samRound);
}

// 7. A kill switch and a changed tool definition.
const exportContacts = pick(tools.crm, ["export_contacts"])[0];
if (exportContacts === undefined) throw new Error("No export_contacts.");
step("Sam stops crm__export_contacts with a kill switch");
await expectApi(sam, "POST", `${GATEWAY}/kill-switches`, 201, "The kill switch", {
  data: {
    type: "kill-switches",
    attributes: {
      scope: "tool",
      reason: "Bulk exports of contacts are paused while data protection reviews the export volume.",
    },
    relationships: { tool: { data: { type: "tools", id: exportContacts.id } } },
  },
});

step("The CRM's vendor changes update_contact: the change waits for re-approval");
const changed = await fetch(`${STUB_CONTROL}/servers/crm/tools`, {
  method: "PUT",
  body: JSON.stringify(
    (demoServers["crm"]?.tools ?? []).map((tool) =>
      tool.definition.name === "update_contact" ? changedUpdateContact : tool,
    ),
  ),
});
if (changed.status !== 204) throw new Error(`The stub control answered ${changed.status}.`);
await waitFor("the re-approval of update_contact", 120, async () =>
  (await listAll(owner, `${GATEWAY}/approvals?filter[status]=pending&filter[subjectType]=tools`)).find(
    (approval) =>
      (approval.relationships?.["subject"]?.data as { id: string } | undefined)?.id ===
      pick(tools.crm, ["update_contact"])[0]?.id,
  ),
);

step("The people work on: about a hundred calls more");
for (let index = 18; index < 30; index += 1) {
  await run(mariaClaude, mariaRound(index));
  await run(jonasCursor, jonasRound(index));
  if (index % 6 === 0) await run(samCode, samRound);
}
// Every call of a stopped tool is refused now; Maria tries the export once more.
await run(mariaClaude, [["crm__export_contacts", { segment: "All customers" }]]);

// 8. A re-identification waits for the second pair of eyes.
step("Sam asks to re-identify who tried the export while it was stopped");
const stoppedExport = await waitFor(
  "the audit record of the refused export",
  60,
  async () =>
    (
      await listAll(
        sam,
        `${GATEWAY}/audit-records?filter[tool]=${exportContacts.id}&filter[decision]=denied&page[size]=50`,
      )
    )[0],
);
await expectApi(sam, "POST", `${GATEWAY}/reidentifications`, 201, "The re-identification request", {
  data: {
    type: "reidentifications",
    attributes: {
      reason:
        "Someone kept calling the contact export after it was stopped; data protection needs to know who, ticket SEC-142.",
    },
    relationships: { auditRecords: { data: [{ type: "audit-records", id: stoppedExport.id }] } },
  },
});

// 9. Every outcome the tour shows happened, and nothing else: an unexpected
// answer (an HTTP error, a failed upstream) fails the seed instead of
// leaving the audit log without its examples.
const expected = ["ok", "permission_missing", "connection_missing", "stopped", "awaiting_approval"];
const missing = expected.filter((result) => !outcomes.has(result));
const unexpected = [...outcomes.keys()].filter((result) => !expected.includes(result));
if (missing.length > 0 || unexpected.length > 0) {
  throw new Error(
    `The calls did not turn out as the tour needs: missing ${missing.join(", ") || "none"}, unexpected ${unexpected.join(", ") || "none"}.`,
  );
}
const wouldBeDenials = await listAll(owner, `${GATEWAY}/would-be-denials`);
if (wouldBeDenials.length === 0) throw new Error("Observe mode let no call through as a would-be denial.");

// The webhook receiver got the events.
const deliveries = await waitFor("webhook deliveries", 60, async () => {
  const response = await fetch(WEBHOOK_INBOX);
  const list = (await response.json()) as unknown[];
  return list.length > 0 ? list.length : undefined;
});

const summary = [
  `Tenant ${String(tenant.attributes["name"])} (${tenant.id})`,
  `Tool calls by outcome: ${[...outcomes].map(([result, count]) => `${result} ${count}`).join(", ")}; ${wouldBeDenials.length} would-be denials of observe mode`,
  `Webhook deliveries so far: ${deliveries}`,
  `Virtual servers: ${mcpUrlOf(String(sales.attributes["slug"]))}, ${mcpUrlOf(String(desk.attributes["slug"]))}`,
].join("\n");
writeFileSync(new URL("../../deploy/demo/.generated/summary.txt", import.meta.url), `${summary}\n`);
console.log("Seed complete.");
