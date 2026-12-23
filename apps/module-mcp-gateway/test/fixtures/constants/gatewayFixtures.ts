import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureApprovals } from "./fixtureApprovals.ts";
import { fixtureAuditRecords } from "./fixtureAuditRecords.ts";
import { fixtureCatalog } from "./fixtureCatalog.ts";
import { fixtureConnections } from "./fixtureConnections.ts";
import { fixtureDirectory } from "./fixtureDirectory.ts";
import { fixtureKillSwitches } from "./fixtureKillSwitches.ts";
import { fixturePermissions } from "./fixturePermissions.ts";
import { fixtureRecommendations } from "./fixtureRecommendations.ts";
import { fixtureReidentifications } from "./fixtureReidentifications.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { fixtureSettingChanges } from "./fixtureSettingChanges.ts";
import { fixtureTemplates } from "./fixtureTemplates.ts";
import { fixtureTools } from "./fixtureTools.ts";
import { fixtureVirtualServers } from "./fixtureVirtualServers.ts";
import { fixtureWouldBeDenials } from "./fixtureWouldBeDenials.ts";
import { pseudonyms } from "./pseudonyms.ts";

const { jira, confluence, crm, tickets, wiki } = fixtureServers;

/**
 * A tenant with two approved servers (Jira, Confluence), a blocked one, one
 * waiting for approval and one waiting for its credential; a virtual server
 * that still selects a tool of the blocked server and one whose changed
 * definition awaits re-approval; two catalog templates; and approval
 * requests for the waiting server and the changed definition. Access:
 * Confluence is in observe mode with 37 would-be denials; the platform team
 * may call Jira's tools and Ben one Confluence tool; Jira's `create_issue`
 * is stopped, and a person's stop was lifted; Jira's template recommends a
 * permission; the directory holds three users, two teams and a bot.
 */
export const gatewayFixtures: GatewayFixtures = {
  servers: [jira, confluence, crm, tickets, wiki],
  tools: fixtureTools,
  virtualServers: fixtureVirtualServers,
  templates: fixtureTemplates,
  credentialModes: [{ id: "none" }, { id: "secret_reference" }, { id: "oauth_per_person" }],
  approvals: fixtureApprovals,
  permissions: fixturePermissions,
  killSwitches: fixtureKillSwitches,
  directory: fixtureDirectory,
  teamMembers: {
    [fixtureId("tea", 1)]: [fixtureId("usr", 1), fixtureId("sac", 1)],
    [fixtureId("tea", 2)]: [fixtureId("usr", 2)],
  },
  recommendations: fixtureRecommendations,
  wouldBeDenials: fixtureWouldBeDenials,
  catalog: fixtureCatalog,
  connections: fixtureConnections,
  auditRecords: fixtureAuditRecords,
  reidentifications: fixtureReidentifications,
  settings: { isSecondApproverRequired: false, serverApprovers: "several" },
  settingChanges: fixtureSettingChanges,
  identities: {
    [pseudonyms[0]]: { userId: fixtureId("usr", 2), displayName: "Ben Builder" },
    [pseudonyms[1]]: { userId: fixtureId("usr", 7), displayName: "Chris Requester" },
    [pseudonyms[2]]: { userId: fixtureId("usr", 1), displayName: "Ada Admin" },
  },
};
