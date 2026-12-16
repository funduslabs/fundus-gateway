import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

const { jira } = fixtureServers;

/** The recommended permissions: Jira's template recommends one for its readers. */
export const fixtureRecommendations: GatewayFixtures["recommendations"] = {
  [jira.id]: [
    {
      id: `${jira.id}.readers`,
      recommendation: "readers",
      templateId: "atlassian-rovo",
      templateVersion: 1,
      audience: "selected_teams",
      description: {
        en: "Search and read issues: for the teams that work with Jira.",
        de: "Vorgänge suchen und lesen: für die Teams, die mit Jira arbeiten.",
      },
      tools: [
        { id: tools[0].id, name: tools[0].name, exposedName: tools[0].exposedName },
        { id: tools[1].id, name: tools[1].name, exposedName: tools[1].exposedName },
      ],
      missingTools: ["list_projects"],
    },
  ],
};
