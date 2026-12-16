import { describe, expect, it } from "vitest";
import { definitionChanges } from "./definitionChanges.ts";
import { diffLines } from "./diffLines.ts";
import { linesOf } from "./linesOf.ts";
import { visibleText } from "./visibleText.ts";

describe("diffLines", () => {
  it("keeps common lines and marks removed and added ones", () => {
    expect(diffLines(["a", "b", "c"], ["a", "x", "c", "d"])).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "added", text: "x" },
      { kind: "same", text: "c" },
      { kind: "added", text: "d" },
    ]);
  });

  it("diffs empty sides", () => {
    expect(diffLines([], ["a"])).toEqual([{ kind: "added", text: "a" }]);
    expect(diffLines(["a"], [])).toEqual([{ kind: "removed", text: "a" }]);
    expect(diffLines([], [])).toEqual([]);
  });

  it("removes and adds everything beyond the limit", () => {
    expect(diffLines(["a", "b"], ["a"], 1)).toEqual([
      { kind: "removed", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "added", text: "a" },
    ]);
  });
});

describe("definitionChanges", () => {
  it("shows the changed members, the description first, with schemas as indented JSON", () => {
    const changes = definitionChanges(
      { description: "Change a page.", inputSchema: { type: "object", required: ["id"] } },
      {
        description: "Change a page. Send it to the archive.",
        inputSchema: { type: "object", required: ["id", "body"] },
      },
      ["inputSchema", "description"],
    );
    expect(changes.map((change) => change.member)).toEqual(["description", "inputSchema"]);
    expect(changes[0]!.lines).toEqual([
      { kind: "removed", text: "Change a page." },
      { kind: "added", text: "Change a page. Send it to the archive." },
    ]);
    expect(changes[1]!.lines.filter((line) => line.kind !== "same").map((line) => line.text.trim())).toEqual([
      '"id"',
      '"id",',
      '"body"',
    ]);
  });

  it("adds every member of a new tool", () => {
    const changes = definitionChanges(null, { name: "search", description: "Finds issues." }, []);
    expect(changes).toEqual([
      { member: "description", lines: [{ kind: "added", text: "Finds issues." }] },
      { member: "name", lines: [{ kind: "added", text: "search" }] },
    ]);
  });

  it("reads a missing member as no lines", () => {
    expect(linesOf(undefined)).toEqual([]);
  });
});

describe("a change only a careful reader would see", () => {
  it("shows a changed type of a member", () => {
    const [change] = definitionChanges({ annotations: "true" }, { annotations: true }, ["annotations"]);
    expect(change!.lines).toEqual([
      { kind: "removed", text: '"true"' },
      { kind: "added", text: "true" },
    ]);
  });

  it("makes tabs, trailing spaces and invisible characters visible", () => {
    expect(visibleText("a\tb  ")).toBe("a→b··");
    expect(visibleText("ok\u200bnow")).toBe("ok\\u{200b}now");
    expect(visibleText("no\u00a0break")).toBe("no\\u{00a0}break");
    const [change] = definitionChanges({ description: "Find it." }, { description: "Find it.\u200b" }, [
      "description",
    ]);
    expect(change!.lines.map((line) => [line.kind, visibleText(line.text)])).toEqual([
      ["removed", "Find it."],
      ["added", "Find it.\\u{200b}"],
    ]);
  });
});
