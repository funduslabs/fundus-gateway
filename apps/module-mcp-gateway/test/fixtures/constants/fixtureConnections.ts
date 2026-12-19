import type { IConnection } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureCreatedAt as createdAt } from "./fixtureCreatedAt.ts";
import { fixtureServers } from "./fixtureServers.ts";

const { jira, confluence } = fixtureServers;

/** The session's connections: an active one to Jira and a broken one to Confluence. */
export const fixtureConnections: IConnection[] = [
  {
    id: fixtureId("mcn", 1),
    serverId: jira.id,
    serverName: jira.name,
    status: "active",
    connectedAt: createdAt,
    lastUsedAt: "2026-11-25T08:15:00.000Z",
    scopes: ["read", "write"],
  },
  {
    id: fixtureId("mcn", 2),
    serverId: confluence.id,
    serverName: confluence.name,
    status: "broken",
    connectedAt: createdAt,
    lastUsedAt: null,
    scopes: null,
  },
];
