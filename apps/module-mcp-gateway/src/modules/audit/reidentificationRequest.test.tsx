import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pseudonyms } from "../../../test/fixtures/constants/pseudonyms.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";
import { auditRows } from "./services/auditRows.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The request the console sends for the calls of the second pseudonym the list shows. */
const citedRequest = {
  data: {
    type: "reidentifications",
    attributes: { reason: "Incident INC-4713: repeated calls of a tool waiting for approval." },
    relationships: {
      auditRecords: {
        data: [
          { type: "audit-records", id: fixtureId("aud", 7) },
          { type: "audit-records", id: fixtureId("aud", 2) },
          { type: "audit-records", id: fixtureId("aud", 6) },
        ],
      },
    },
  },
};

describe("re-identification from a pseudonym", () => {
  it("asks from a pseudonym, citing the calls of it the list shows", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole(`/audit?principal=${pseudonyms[1]}`, {
      permissions: auditAnalyst,
      fetch: gateway,
    });
    await auditRows();

    fireEvent.click(screen.getByRole("button", { name: "Request re-identification" }));
    const dialog = await screen.findByRole("dialog", { name: "Request re-identification" });
    expect(
      within(dialog).getByText("The request cites 3 calls of the pseudonym", { exact: false }),
    ).toBeDefined();
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "Incident INC-4713: repeated calls of a tool waiting for approval." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the request" }));
    expect(await screen.findByText("Waiting for a second person")).toBeDefined();
    const sent = test.requests.find((request) => request.method === "POST");
    expect(await sent?.clone().json()).toEqual(citedRequest);
  });
});

describe("re-identification while another request waits", () => {
  it("says when a request for the pseudonym already waits for a decision", async () => {
    await openConsole(`/audit?record=${fixtureId("aud", 1)}`, {
      permissions: auditAnalyst,
      fetch: fakeGateway(),
    });
    const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
    fireEvent.click(within(panel).getByRole("button", { name: "Request re-identification" }));
    fireEvent.change(within(panel).getByRole("textbox"), {
      target: { value: "Incident INC-4714: a second look at the same person." },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Send the request" }));

    expect((await within(panel).findByRole("alert")).textContent).toContain(
      "A request for this pseudonym already waits for a decision.",
    );
  });
});
