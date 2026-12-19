import { describe, expect, it } from "vitest";
import { pseudonyms } from "../../test/fixtures/constants/pseudonyms.ts";
import { auditFilterOf } from "./auditFilterOf.ts";
import { auditSearchOf } from "./auditSearchOf.ts";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";
import { searchParamsOf } from "./searchParamsOf.ts";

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
});

describe("searchParamsOf", () => {
  it("writes back only what differs from the defaults", () => {
    expect(searchParamsOf(auditSearchOf({}))).toEqual({});
    const search = { principal: pseudonyms[1], decision: "allowed", range: "1h" };
    expect(searchParamsOf(auditSearchOf(search))).toEqual(search);
  });
});
