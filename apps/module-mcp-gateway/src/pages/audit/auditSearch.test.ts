import { describe, expect, it } from "vitest";
import { fixtureId, pseudonyms } from "../../testing/gatewayFixtures.ts";
import { auditFilterOf, auditSearchOf, rangeProblemOf, searchParamsOf } from "./auditSearch.ts";

const now = Date.parse("2026-12-03T12:00:00.000Z");

describe("auditSearchOf", () => {
  it("reads the range, the decision and the ids, and drops what is malformed", () => {
    expect(
      auditSearchOf({
        range: "7d",
        decision: "denied",
        server: fixtureId("srv", 1),
        tool: "jira__search",
        principal: pseudonyms[0],
        record: "aud_1",
        other: "x",
      }),
    ).toEqual({ range: "7d", decision: "denied", server: fixtureId("srv", 1), principal: pseudonyms[0] });
  });

  it("takes a start without a range as a custom range, as the would-be denials link it", () => {
    expect(auditSearchOf({ from: "2026-11-26T12:00:00.000Z", decision: "observed" })).toEqual({
      range: "custom",
      from: "2026-11-26T12:00:00.000Z",
      decision: "observed",
    });
  });

  it("ignores what only looks like a range, such as an inherited property", () => {
    expect(auditSearchOf({ range: "constructor" }).range).toBe("24h");
    expect(auditFilterOf(auditSearchOf({ range: "toString" }), now)?.from).toBe("2026-12-02T12:00:00.000Z");
  });

  it("falls back to the last 24 hours and every decision", () => {
    expect(auditSearchOf({ range: "1y", decision: "maybe", from: "yesterday" })).toEqual({
      range: "24h",
      decision: "all",
    });
  });

  it("writes back only what differs from the defaults", () => {
    expect(searchParamsOf(auditSearchOf({}))).toEqual({});
    const search = { principal: pseudonyms[1], decision: "allowed", range: "1h" };
    expect(searchParamsOf(auditSearchOf(search))).toEqual(search);
  });
});

describe("auditFilterOf", () => {
  it("ends a preset range now and lists each filter", () => {
    expect(
      auditFilterOf(auditSearchOf({ range: "1h", decision: "denied", tool: fixtureId("tol", 1) }), now),
    ).toEqual({
      from: "2026-12-03T11:00:00.000Z",
      to: "2026-12-03T12:00:00.000Z",
      decision: ["denied"],
      tool: [fixtureId("tol", 1)],
    });
  });

  it("keeps a custom range and refuses one that ends before it starts", () => {
    const custom = auditSearchOf({
      range: "custom",
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-02T00:00:00Z",
    });
    expect(auditFilterOf(custom, now)).toEqual({
      from: "2026-12-01T00:00:00.000Z",
      to: "2026-12-02T00:00:00.000Z",
    });
    const reversed = { ...custom, to: "2026-11-30T00:00:00.000Z" };
    expect(rangeProblemOf(reversed)).toBe("toBeforeFrom");
    expect(auditFilterOf(reversed, now)).toBeUndefined();
    expect(rangeProblemOf(auditSearchOf({ range: "custom" }))).toBe("fromMissing");
    // A malformed end blocks the list and the export instead of widening them to now.
    const malformed = auditSearchOf({ from: "2026-12-01T00:00:00Z", to: "2026-12-01T10:0x:00Z" });
    expect(rangeProblemOf(malformed)).toBe("toInvalid");
    expect(auditFilterOf(malformed, now)).toBeUndefined();
  });
});
