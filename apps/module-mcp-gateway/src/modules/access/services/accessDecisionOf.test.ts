import type { KillSwitch, ToolPermissionCheck } from "@fundusstack/mcp-gateway-sdk";
import { describe, expect, it } from "vitest";
import { accessDecisionOf } from "./accessDecisionOf.ts";

/** A check of a granted, available tool for an admitted person. */
const allowed: ToolPermissionCheck = {
  toolId: "tol_1",
  subject: { type: "user", id: "usr_1" },
  allowed: true,
  call: true,
  granted: true,
  available: true,
  admitted: true,
};

/** A kill switch in effect of `scope`. */
function stop(scope: KillSwitch["scope"], reason: string): KillSwitch {
  return {
    id: `ksw_${scope}`,
    scope,
    person: scope === "person" ? { type: "user", id: "usr_1" } : null,
    reason,
    status: "active",
    triggeredAt: "2026-12-01T08:00:00.000Z",
    triggeredBy: { type: "user", id: "usr_2" },
    releaseReason: null,
    releasedAt: null,
    releasedBy: null,
    serverId: scope === "person" ? null : "srv_1",
    toolId: scope === "tool" ? "tol_1" : null,
  };
}

describe("accessDecisionOf for a person", () => {
  it("allows a granted call", () => {
    expect(accessDecisionOf(allowed)).toEqual({ tone: "success", key: "allowed" });
  });

  it("names a missing grant, and observe mode that lets it through", () => {
    const ungranted = { ...allowed, call: false, granted: false };
    expect(accessDecisionOf({ ...ungranted, allowed: false })).toEqual({
      tone: "danger",
      key: "noPermission",
    });
    expect(accessDecisionOf(ungranted)).toEqual({ tone: "warning", key: "observed" });
  });

  it("names the kill switch of the person before anything about the tool", () => {
    const stopped = { ...allowed, allowed: false, call: false, available: false, admitted: false };
    expect(
      accessDecisionOf(stopped, { killSwitches: [stop("tool", "Tool"), stop("person", "Leak")] }),
    ).toEqual({
      tone: "danger",
      key: "stoppedPerson",
      values: { reason: "Leak" },
    });
    expect(accessDecisionOf(stopped)).toEqual({ tone: "danger", key: "notAdmitted" });
  });
});

describe("accessDecisionOf for a tool", () => {
  it("names a stopped server before a stopped tool, and a kill switch before the approval", () => {
    const unavailable = { ...allowed, allowed: false, call: false, available: false };
    expect(
      accessDecisionOf(unavailable, {
        server: { status: "blocked" },
        killSwitches: [stop("tool", "Tool"), stop("server", "Server")],
      }),
    ).toEqual({ tone: "danger", key: "stoppedServer", values: { reason: "Server" } });
    expect(accessDecisionOf(unavailable, { killSwitches: [stop("tool", "Tool")] })).toEqual({
      tone: "danger",
      key: "stoppedTool",
      values: { reason: "Tool" },
    });
    expect(accessDecisionOf(unavailable, { server: { status: "blocked" } })).toEqual({
      tone: "danger",
      key: "serverBlocked",
    });
    expect(accessDecisionOf(unavailable, { tool: { status: "changed" } })).toEqual({
      tone: "danger",
      key: "toolNotApproved",
    });
    // Without the kill switches (no `use_kill_switch`) the reason stays general.
    expect(accessDecisionOf(unavailable)).toEqual({ tone: "danger", key: "notAvailable" });
  });
});

describe("accessDecisionOf with kill switches", () => {
  it("names a kill switch the check does not show yet, since the call path reads it first", () => {
    expect(accessDecisionOf(allowed, { killSwitches: [stop("person", "Leak")] })).toEqual({
      tone: "danger",
      key: "stoppedPerson",
      values: { reason: "Leak" },
    });
    expect(accessDecisionOf(allowed, { killSwitches: [stop("tool", "Tool")] })).toEqual({
      tone: "danger",
      key: "stoppedTool",
      values: { reason: "Tool" },
    });
  });

  it("ignores released kill switches", () => {
    const unavailable = { ...allowed, allowed: false, call: false, available: false };
    expect(
      accessDecisionOf(unavailable, { killSwitches: [{ ...stop("tool", "Old"), status: "released" }] }),
    ).toEqual({
      tone: "danger",
      key: "notAvailable",
    });
  });
});
