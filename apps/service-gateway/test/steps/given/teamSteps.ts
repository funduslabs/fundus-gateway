import { Given } from "@cucumber/cucumber";
import { createUuidV7 } from "@fundusstack/platform-sdk/core";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { relationshipOf } from "../../support/relationshipOf.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";

/** The key under which a scenario remembers the id of a team it created, besides the team's name. */
function teamKeyOf(name: string): string {
  return `team:${name}`;
}

/** The id of a team the scenario created under that name. */
function requireTeam(world: GatewayWorld, name: string): string {
  const id = world.values.get(teamKeyOf(name));
  if (id === undefined) throw new Error(`No team "${name}" in this scenario.`);
  return id;
}

// The fake platform has no team directory; a team is its relationships in
// the platform's base schema (`team#tenant`, `#member`, `#parent`, `#subteam`).

Given(
  "the team {string} of {string}",
  async function (this: GatewayWorld, name: string, organization: string) {
    const id = createUuidV7();
    const { tenantId } = requireOrganization(this, organization);
    await this.fakePlatform.writeRelationships([relationshipOf(`team:${id}#tenant@tenant:${tenantId}`)]);
    this.values.set(name, id);
    this.values.set(teamKeyOf(name), id);
  },
);

Given(
  "{string} is a member of the team {string}",
  async function (this: GatewayWorld, name: string, team: string) {
    const principal = requirePrincipal(this, name);
    await this.fakePlatform.writeRelationships([
      relationshipOf(`team:${requireTeam(this, team)}#member@${principal.type}:${principal.id}`),
    ]);
  },
);

Given(
  "the team {string} is a subteam of {string}",
  async function (this: GatewayWorld, child: string, parent: string) {
    const childId = requireTeam(this, child);
    const parentId = requireTeam(this, parent);
    await this.fakePlatform.writeRelationships([
      relationshipOf(`team:${childId}#parent@team:${parentId}`),
      relationshipOf(`team:${parentId}#subteam@team:${childId}`),
    ]);
  },
);
