import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureServers } from "./fixtureServers.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";

/** The kill switches: Jira's `create_issue` is stopped, and a person's stop was lifted. */
export const fixtureKillSwitches: IKillSwitch[] = [
  {
    id: fixtureId("ksw", 1),
    scope: "tool",
    person: null,
    reason: "Creates duplicate issues; stopped until the vendor ships the fix.",
    status: "active",
    triggeredAt: "2026-12-01T08:00:00.000Z",
    triggeredBy: { type: "user", id: fixtureId("usr", 1) },
    releaseReason: null,
    releasedAt: null,
    releasedBy: null,
    serverId: fixtureServers.jira.id,
    toolId: tools[2].id,
  },
  {
    id: fixtureId("ksw", 2),
    scope: "person",
    person: { type: "user", id: fixtureId("usr", 7) },
    reason: "Unusual export volume.",
    status: "released",
    triggeredAt: "2026-11-20T10:00:00.000Z",
    triggeredBy: { type: "user", id: fixtureId("usr", 1) },
    releaseReason: "The export was a planned migration.",
    releasedAt: "2026-11-20T11:30:00.000Z",
    releasedBy: { type: "user", id: fixtureId("usr", 1) },
    serverId: null,
    toolId: null,
  },
];
