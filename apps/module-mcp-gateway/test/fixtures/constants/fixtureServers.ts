import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureCreatedAt as createdAt } from "./fixtureCreatedAt.ts";

/** A server with the attributes the gateway answers. */
function server(number: number, name: string, prefix: string, status: IServer["status"]): IServer {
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
    statusReason: null,
    isObserved: false,
    template: null,
    createdAt,
    updatedAt: createdAt,
  };
}

const jira: IServer = {
  ...server(1, "Jira", "jira", "approved"),
  template: { id: "atlassian-rovo", version: 1 },
};
const confluence: IServer = { ...server(2, "Confluence", "confluence", "approved"), isObserved: true };
const crm: IServer = {
  ...server(3, "Legacy CRM", "crm", "blocked"),
  credentialMode: "secret_reference",
  statusReason: "The vendor reported a data leak; blocked until the fix is installed.",
};
const tickets: IServer = {
  ...server(4, "Ticket archive", "tickets", "pending_approval"),
  credentialMode: "secret_reference",
};
const wiki: IServer = {
  ...server(5, "Team wiki", "wiki", "discovery_pending"),
  credentialMode: "secret_reference",
  discoveryNextStep: "configure_credentials",
  discoveredAt: null,
};

/**
 * The servers of the fixtures' tenant: Jira and Confluence approved
 * (Confluence in observe mode), a blocked CRM, a ticket archive waiting for
 * approval and a wiki waiting for its credential.
 */
export const fixtureServers = { jira, confluence, crm, tickets, wiki };
