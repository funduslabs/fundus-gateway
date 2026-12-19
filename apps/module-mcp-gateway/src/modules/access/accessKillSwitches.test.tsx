import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { securityLead } from "./constants/securityLead.ts";
import { openAccess } from "./services/openAccess.ts";
import { pickSubject } from "./services/pickSubject.ts";
import { stopPerson } from "./services/stopPerson.ts";

afterEach(cleanup);

describe("kill switches in the console", () => {
  it("stops a person again after the stop was lifted, as a new request", async () => {
    const { test } = await openAccess(`/access/subjects/user/${fixtureId("usr", 2)}`);

    await stopPerson("Leaked token.");
    fireEvent.click(screen.getByRole("button", { name: "Lift the stop" }));
    const lift = await screen.findByRole("dialog", { name: "Lift this kill switch?" });
    fireEvent.change(within(lift).getByLabelText(/^Why lift it/u), { target: { value: "Rotated." } });
    fireEvent.click(within(lift).getByRole("button", { name: "Lift the stop" }));
    expect(await screen.findByRole("button", { name: "Stop this person" })).toBeDefined();
    await stopPerson("Leaked token.");

    const triggers = test.requests.filter(
      (request) => request.method === "POST" && request.url.endsWith("/kill-switches"),
    );
    expect(triggers).toHaveLength(2);
    expect(triggers[0]!.headers.get("idempotency-key")).not.toBe(triggers[1]!.headers.get("idempotency-key"));
  });

  it("says when the target is stopped already", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 1)}`, securityLead);

    const tools = await screen.findByRole("table", { name: "Tools" });
    const row = (await within(tools).findByText("jira__create_issue")).closest("tr")!;
    expect(await within(row).findByText(/^Blocked by kill switch: Creates duplicate/u)).toBeDefined();
    expect(within(row).getByRole("button", { name: "Lift the stop" })).toBeDefined();
  });
});

describe("the global stop in the console", () => {
  it("lifts a kill switch only with a reason and keeps it in the history", async () => {
    const { test } = await openAccess("/kill-switches");

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    const row = (await within(inEffect).findByText(/^Creates duplicate issues/u)).closest("tr")!;
    expect(await within(row).findByText("jira__create_issue")).toBeDefined();
    fireEvent.click(within(row).getByRole("button", { name: "Lift the stop" }));
    const dialog = await screen.findByRole("dialog", { name: "Lift this kill switch?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift the stop" }));
    expect(await within(dialog).findByText("Enter a reason.")).toBeDefined();
    fireEvent.change(within(dialog).getByLabelText(/^Why lift it/u), { target: { value: "Fix installed." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift the stop" }));

    expect(await screen.findByText("Nothing is stopped")).toBeDefined();
    const history = await screen.findByRole("table", { name: "Lifted" });
    expect(await within(history).findByText("Fix installed.")).toBeDefined();
    const release = test.requests.find((request) => request.url.endsWith("/release"));
    expect(await release?.clone().json()).toEqual({ meta: { reason: "Fix installed." } });
  });

  it("forgets the chosen person when the global stop switches scope", async () => {
    const { test } = await openAccess("/kill-switches");

    fireEvent.click(await screen.findByRole("button", { name: "Stop…" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop something now" });
    const person = within(dialog).getByRole("group", { name: "Person or agent" });
    await pickSubject(person, "User", "ben", "Ben Builder");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Server" }));
    fireEvent.click(within(dialog).getByRole("radio", { name: "Person" }));
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leak." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    expect(await within(dialog).findByText("Choose what to stop.")).toBeDefined();
    expect(test.requests.filter((request) => request.method === "POST")).toEqual([]);
  });
});

describe("kill switches of servers and tools in the console", () => {
  it("stops a server from the global stop", async () => {
    await openAccess("/kill-switches");

    fireEvent.click(await screen.findByRole("button", { name: "Stop…" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop something now" });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Server" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));
    expect(await within(dialog).findByText("Choose what to stop.")).toBeDefined();
    fireEvent.click(await within(dialog).findByRole("radio", { name: /^Confluence/u }));
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Vendor incident." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    expect(await within(inEffect).findByText("Vendor incident.")).toBeDefined();
    expect(await within(inEffect).findByRole("link", { name: "Confluence" })).toBeDefined();
  });

  it("stops a tool from its server's access and shows it stopped", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 2)}`);

    const tools = await screen.findByRole("table", { name: "Tools" });
    const row = (await within(tools).findByText("confluence__get_page")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Stop" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop confluence__get_page?" });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaks drafts." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    expect(await within(row).findByText("Blocked by kill switch: Leaks drafts.")).toBeDefined();
    expect(within(row).getByRole("button", { name: "Lift the stop" })).toBeDefined();
  });
});
