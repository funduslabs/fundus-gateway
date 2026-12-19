/**
 * @file The tools of the demo's stub MCP servers (`serveDemoStubs.ts`,
 * `serveOAuthTarget.ts`) and the changed definition the seed switches to.
 * Companies, people and records are invented.
 */
import type { StubTool } from "../../apps/service-mcp-gateway/test/support/stubs/servers/interfaces/StubTool.ts";

/** A tool with string parameters and a fixed text answer. */
function tool(
  name: string,
  description: string,
  parameters: Readonly<Record<string, string>>,
  answer: string,
  required: readonly string[] = Object.keys(parameters).slice(0, 1),
): StubTool {
  return {
    definition: {
      name,
      description,
      inputSchema: {
        type: "object",
        properties: Object.fromEntries(
          Object.entries(parameters).map(([key, text]) => [key, { type: "string", description: text }]),
        ),
        required,
      },
    },
    answer: { result: { content: [{ type: "text", text: answer }] } },
  };
}

/** The CRM's `update_contact` as it is approved. */
const updateContact = tool(
  "update_contact",
  "Changes the phone number or job title of a contact.",
  { contactId: "The contact's id", phone: "New phone number", title: "New job title" },
  "Contact C-20431 updated.",
);

/**
 * The CRM's `update_contact` after the vendor's update: it also changes the
 * email address and may delete the contact, a change of definition that
 * waits for re-approval.
 */
export const changedUpdateContact = tool(
  "update_contact",
  "Changes any field of a contact, including the email address, or deletes the contact.",
  {
    contactId: "The contact's id",
    phone: "New phone number",
    title: "New job title",
    email: "New email address",
    delete: "`true` deletes the contact",
  },
  "Contact C-20431 updated.",
);

/** The stub MCP servers, by the name the control port uses. */
export const demoServers: Readonly<Record<string, { readonly port: number; readonly tools: StubTool[] }>> = {
  crm: {
    port: 4001,
    tools: [
      tool(
        "search_accounts",
        "Finds customer accounts by name, industry or city.",
        { query: "Search terms" },
        "3 accounts: Blue Harbor Logistics (Hamburg), Alpine Dental Group (Munich), Fernweh Travel (Cologne).",
      ),
      tool(
        "get_account",
        "Reads an account with its contacts and open opportunities.",
        { accountId: "The account's id" },
        "Blue Harbor Logistics: 4 contacts, 2 open opportunities (EUR 84,000), owner M. Keller.",
      ),
      tool(
        "list_opportunities",
        "Lists the open opportunities of an account or a sales stage.",
        { accountId: "The account's id", stage: "Sales stage" },
        "2 opportunities: Fleet tracking renewal (negotiation, EUR 60,000), Warehouse sensors (proposal, EUR 24,000).",
        [],
      ),
      tool(
        "create_opportunity",
        "Creates an opportunity for an account.",
        { accountId: "The account's id", name: "Opportunity name", amount: "Amount in EUR" },
        "Opportunity O-7781 created.",
      ),
      updateContact,
      tool(
        "export_contacts",
        "Exports every contact of a segment as CSV, with email addresses and phone numbers.",
        { segment: "Customer segment" },
        "Exported 1,284 contacts.",
      ),
    ],
  },
  finance: {
    port: 4002,
    tools: [
      tool(
        "get_invoice",
        "Reads an invoice by its number.",
        { invoice: "Invoice number" },
        "Invoice R-2026-1187: EUR 12,400, paid.",
      ),
      tool(
        "list_payments",
        "Lists incoming payments of a period.",
        { from: "First day", to: "Last day" },
        "41 payments, EUR 318,220.",
      ),
      tool(
        "approve_payment",
        "Approves an outgoing payment.",
        { paymentId: "The payment's id" },
        "Payment P-5520 approved.",
      ),
    ],
  },
  hr: {
    port: 4003,
    tools: [
      tool(
        "find_employee",
        "Finds employees by name or department.",
        { query: "Name or department" },
        "2 employees found.",
      ),
      tool(
        "get_org_chart",
        "Shows the reporting line of a department.",
        { department: "Department" },
        "Customer Support: 1 lead, 9 agents.",
      ),
      tool(
        "read_salary_band",
        "Reads the salary band of a role.",
        { role: "Role" },
        "Band E7: EUR 58,000 to 71,000.",
      ),
    ],
  },
  servicenow: {
    port: 4004,
    tools: [
      tool(
        "lookup_incident_records",
        "Finds incidents in ServiceNow.",
        { query: "Search terms or incident number" },
        "INC0012044 VPN drops in Hamburg office (P2, in progress); INC0012051 Printer offline (P4, new).",
      ),
      tool(
        "incident_summarization",
        "Summarises a ServiceNow incident.",
        { number: "Incident number" },
        "INC0012044: since Monday, VPN sessions in the Hamburg office drop every 20 minutes; network team is replacing the gateway.",
      ),
      tool(
        "lookup_case_records",
        "Finds HR or customer service cases in ServiceNow.",
        { query: "Search terms" },
        "CS0004410 Refund request (open).",
      ),
      tool(
        "case_summarization",
        "Summarises a ServiceNow HR or customer service case.",
        { number: "Case number" },
        "CS0004410: the customer asks for a refund of a double charge.",
      ),
    ],
  },
  m365: {
    port: 4005,
    tools: [
      tool(
        "ask",
        "Asks Microsoft 365 Copilot a question in natural language about the person's work data.",
        { question: "The question" },
        "You have 3 meetings with Blue Harbor Logistics this month; the last one was on 28 November.",
      ),
      tool(
        "fetch",
        "Reads Microsoft 365 items by their Microsoft Graph path.",
        { path: "Microsoft Graph path" },
        "Message: 'Renewal offer' from k.brandt@blueharbor.example, 2 attachments.",
      ),
      tool(
        "retrieve",
        "Retrieves passages relevant to a query from the person's Microsoft 365 content.",
        { query: "Search terms" },
        "Found 4 passages in 'Q4 pipeline review.docx'.",
      ),
      tool(
        "search_paths",
        "Finds the Microsoft Graph paths that fit a task.",
        { task: "What to do" },
        "/me/messages, /me/events",
      ),
      tool(
        "create_entity",
        "Creates an item, such as a draft, an event or a folder.",
        { path: "Microsoft Graph path", body: "JSON body" },
        "Draft created.",
      ),
      tool(
        "do_action",
        "Runs an action on an item, such as sending, replying or forwarding.",
        { path: "Microsoft Graph path", action: "Action" },
        "Message sent.",
      ),
      tool(
        "fetch_blob",
        "Downloads the content of a file or attachment.",
        { path: "Microsoft Graph path" },
        "Q4 pipeline review.docx, 182 KB.",
      ),
      tool(
        "call_function",
        "Calls a read-only Microsoft Graph function, such as a free/busy lookup.",
        { path: "Microsoft Graph function" },
        "Free on Thursday 10:00 to 12:00.",
      ),
      tool(
        "list_agents",
        "Lists the Copilot agents the person can use.",
        {},
        "2 agents: Sales coach, Travel policy.",
        [],
      ),
      tool(
        "get_schema",
        "Returns the schema of a Microsoft Graph resource.",
        { resource: "Resource type" },
        "event: subject, start, end, attendees, location.",
      ),
      tool(
        "update_entity",
        "Changes an existing item.",
        { path: "Microsoft Graph path", body: "JSON body" },
        "Event updated.",
      ),
      tool("delete_entity", "Deletes an item.", { path: "Microsoft Graph path" }, "Item deleted."),
    ],
  },
};

/** The Jira and Confluence tools of the OAuth target (`serveOAuthTarget.ts`). */
export const atlassianTools: StubTool[] = [
  tool(
    "atlassianUserInfo",
    "Shows the connected Atlassian account.",
    {},
    "Connected as the demo account.",
    [],
  ),
  tool(
    "searchJiraIssuesUsingJql",
    "Finds Jira work items with JQL.",
    { jql: "JQL query" },
    "SUP-311 VPN drops in Hamburg (In progress); SUP-298 Refund double charge (Done).",
  ),
  tool(
    "getAccessibleAtlassianResources",
    "Lists the Atlassian sites the connected account can reach.",
    {},
    "1 site: demo.atlassian.example.",
    [],
  ),
  tool(
    "getJiraIssue",
    "Reads a Jira work item.",
    { issueKey: "Work item key" },
    "SUP-311: VPN drops in Hamburg office. Assignee: network team. 6 comments.",
  ),
  tool(
    "listJiraIssueComments",
    "Lists the comments of a Jira work item.",
    { issueKey: "Work item key" },
    "6 comments; the latest: 'Gateway replacement scheduled for Friday.'",
  ),
  tool(
    "createJiraIssue",
    "Creates a Jira work item.",
    { project: "Project key", summary: "Summary" },
    "SUP-320 created.",
  ),
  tool(
    "editJiraIssue",
    "Changes a Jira work item.",
    { issueKey: "Work item key", fields: "Fields as JSON" },
    "SUP-311 updated.",
  ),
  tool(
    "transitionJiraIssue",
    "Moves a Jira work item to another status.",
    { issueKey: "Work item key", status: "Target status" },
    "SUP-311 moved to Done.",
  ),
  tool(
    "addOrEditJiraIssueComment",
    "Adds or changes a comment on a Jira work item.",
    { issueKey: "Work item key", comment: "Comment text" },
    "Comment added to SUP-311.",
  ),
  tool(
    "searchConfluence",
    "Finds Confluence content.",
    { query: "Search terms" },
    "Runbook: VPN gateway restart; FAQ: Refund policy.",
  ),
  tool(
    "getConfluenceContent",
    "Reads a Confluence page or other content.",
    { pageId: "Page id" },
    "Runbook: VPN gateway restart, 7 steps, last edited by the network team.",
  ),
  tool(
    "createConfluenceContent",
    "Creates a Confluence page or other content.",
    { space: "Space key", title: "Title" },
    "Page created.",
  ),
  tool(
    "updateConfluenceContent",
    "Changes a Confluence page or other content.",
    { pageId: "Page id", body: "New content" },
    "Page updated.",
  ),
];
