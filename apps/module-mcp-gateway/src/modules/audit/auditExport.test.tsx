import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";
import { auditRows } from "./services/auditRows.ts";

/** The files the console handed the browser to save. */
let saved: Blob[] = [];

beforeEach(() => {
  saved = [];
  URL.createObjectURL = vi.fn<(blob: Blob) => string>((blob) => {
    saved.push(blob);
    return "blob:audit";
  });
  URL.revokeObjectURL = vi.fn<(url: string) => void>();
  // jsdom does not navigate; a download link is only clicked.
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The lines of the first saved file, each parsed as JSON. */
async function savedLines<T>(): Promise<T[]> {
  return (await saved[0]!.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as T);
}

describe("the audit explorer's OCSF export", () => {
  it("exports the filtered range as OCSF, and the export is recorded", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole("/audit?decision=denied", {
      permissions: auditAnalyst,
      fetch: gateway,
    });
    await auditRows();

    fireEvent.click(screen.getByRole("button", { name: "Export OCSF" }));

    await waitFor(() =>
      expect(test.toasts.map((toast) => toast.title)).toContain(
        "Exported 3 calls as OCSF. The export was recorded.",
      ),
    );
    expect(gateway.exports).toHaveLength(1);
    expect(gateway.exports[0]!.format).toBe("ocsf");
    expect(gateway.exports[0]!.filter["filter[decision]"]).toBe("denied");
    expect(Date.parse(gateway.exports[0]!.filter["filter[from]"]!)).toBeLessThan(Date.now());
    const lines = await savedLines<Record<string, unknown>>();
    expect(lines.map((line) => [line["class_uid"], line["action"]])).toEqual([
      [6003, "Denied"],
      [6003, "Denied"],
      [6003, "Denied"],
    ]);
  });
});

describe("the audit explorer's JSON export", () => {
  it("exports as JSON only the calls that had ended", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole("/audit", { permissions: auditAnalyst, fetch: gateway });
    expect(await auditRows()).toHaveLength(7);

    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));

    await waitFor(() =>
      expect(test.toasts.map((toast) => toast.title)).toContain(
        "Exported 6 calls as JSON. The export was recorded.",
      ),
    );
    const lines = await savedLines<{ id: string }>();
    expect(lines.map((line) => line.id)).not.toContain(fixtureId("aud", 7));
    // A preset range is bounded at both ends, so the file holds what its label names.
    expect(gateway.exports[0]!.filter["filter[to]"]).toBeDefined();
  });
});
