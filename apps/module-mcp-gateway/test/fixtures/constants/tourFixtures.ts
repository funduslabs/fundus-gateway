import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { gatewayFixtures } from "./gatewayFixtures.ts";

/**
 * A demo as the guided tour finds it: the fixtures' tenant, whose catalog
 * also has "Customer cases" of the example company with the ticket the
 * tour's own call reads.
 */
export const tourFixtures: GatewayFixtures = {
  ...gatewayFixtures,
  catalog: [
    {
      id: fixtureId("vsr", 3),
      name: "Customer cases",
      slug: "customer-cases",
      description: "Customers, loan applications and tickets for Advice and Loan Processing.",
      mcpPath: "/api/mcp-gateway/v1/mcp/customer-cases",
      tools: [
        {
          toolId: fixtureId("tol", 9),
          exposedName: "tickets__get_ticket",
          name: "get_ticket",
          title: "Read a ticket",
          description: { en: "Reads a ticket with its comments.", de: "Reads a ticket with its comments." },
          descriptionSource: "server",
          serverId: fixtureServers.tickets.id,
          serverName: "Ticket system",
          isUsable: true,
          reason: null,
          connection: "not_required",
        },
      ],
    },
    ...gatewayFixtures.catalog,
  ],
};
