import type { ISettingChange } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";

/** Ada switched the second person on, and Ben off again a day later. */
export const fixtureSettingChanges: ISettingChange[] = [
  {
    id: fixtureId("sch", 2),
    setting: "isSecondApproverRequired",
    previousValue: true,
    newValue: false,
    changedBy: { type: "user", id: fixtureId("usr", 2) },
    changedAt: "2026-11-21T09:30:00.000Z",
  },
  {
    id: fixtureId("sch", 1),
    setting: "isSecondApproverRequired",
    previousValue: false,
    newValue: true,
    changedBy: { type: "user", id: fixtureId("usr", 1) },
    changedAt: "2026-11-20T08:00:00.000Z",
  },
];
