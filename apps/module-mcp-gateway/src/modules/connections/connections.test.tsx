import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { openConsole } from "../../services/openConsole.tsx";

afterEach(cleanup);

describe("my connections in the console", () => {
  it("lists the person's connections and revokes one after a confirmation", async () => {
    const { test } = await openConsole("/connections", { fetch: fakeGateway() });

    const table = await screen.findByRole("table", { name: "My connections" });
    const jira = (await within(table).findByText("Jira")).closest("tr")!;
    expect(within(jira).getByText("Active")).toBeDefined();
    const confluence = within(table).getByText("Confluence").closest("tr")!;
    expect(within(confluence).getByRole("button", { name: "Connect again" })).toBeDefined();
    expect(within(confluence).getByText("Not used yet")).toBeDefined();

    fireEvent.click(within(jira).getByRole("button", { name: "Revoke" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Revoke your connection to Jira?")).toBeDefined();
    fireEvent.click(within(dialog).getByRole("button", { name: "Revoke connection" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await waitFor(() => expect(screen.queryByText("Jira")).toBeNull());
    expect(test.toasts).toEqual([{ title: "Connection to Jira revoked", tone: "success" }]);
    expect(test.requests.some((request) => request.method === "DELETE")).toBe(true);
  });
});
