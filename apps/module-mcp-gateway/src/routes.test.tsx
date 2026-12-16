import { slug } from "@fundusstack/mcp-gateway-contracts";
import { isModuleRoutes } from "@funduslabs/module-sdk";
import { createModuleStoryRouter, uncoveredRoutes } from "@funduslabs/storybook";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { eventRefetchDelayMs } from "./console/useGatewayEvents.ts";
import * as routeStories from "./routes.stories.tsx";
import type { RouteParameter } from "./routes.stories.tsx";
import routes from "./routes.tsx";
import { gatewayFetch } from "./testing/gatewayFetch.ts";
import { openConsole } from "./testing/openConsole.tsx";

afterEach(cleanup);

describe("./routes", () => {
  it("is a defineRoutes result with English and German texts", () => {
    expect(isModuleRoutes(routes)).toBe(true);
    expect(Object.keys(routes.translations)).toEqual(["en", "de"]);
  });

  it("has a story in routes.stories.tsx for every route", () => {
    const { router } = createModuleStoryRouter({ routes, product: { slug } });
    const paths = Object.entries(routeStories)
      .filter(([name]) => name !== "default")
      .map(([, story]) => `/${slug}${(story.parameters as { route: RouteParameter }).route.path}`);

    expect(uncoveredRoutes(router, paths)).toEqual([]);
  });

  it.each([
    ["", "Overview", []],
    ["/catalog", "Catalog", []],
    ["/connections", "My connections", []],
    ["/servers", "Servers", ["mcp-gateway.manage_servers"]],
    ["/servers/new", "Register a server", ["mcp-gateway.manage_servers"]],
    ["/approvals", "Approvals", ["mcp-gateway.approve_servers"]],
    ["/virtual-servers", "Virtual servers", ["mcp-gateway.manage_servers"]],
    ["/virtual-servers/new", "New virtual server", ["mcp-gateway.manage_servers"]],
    ["/access", "Access", ["mcp-gateway.manage_servers"]],
    ["/kill-switches", "Kill switches", ["mcp-gateway.use_kill_switch"]],
    ["/audit", "Audit", ["mcp-gateway.read_audit"]],
    [
      "/audit/reidentifications",
      "Re-identifications",
      ["mcp-gateway.read_audit", "mcp-gateway.reidentify_audit"],
    ],
  ])("opens /mcp-gateway%s with the page %s", async (path, title, permissions) => {
    openConsole(path, { permissions });

    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeDefined();
    expect(screen.queryByText("You cannot open this area")).toBeNull();
  });

  it.each([
    "/servers",
    "/servers/new",
    "/approvals",
    "/virtual-servers",
    "/virtual-servers/new",
    "/access",
    "/kill-switches",
    "/audit",
    "/audit/reidentifications",
  ])("explains %s to a user without its permission", async (path) => {
    const { test } = openConsole(path);

    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });

  it("opens an area for its permission as a platform from before <slug>.<name> names it", async () => {
    openConsole("/servers", { permissions: ["mcp_gateway.manage_servers"] });

    expect(await screen.findByRole("heading", { level: 1, name: "Servers" })).toBeDefined();
    expect(screen.queryByText("You cannot open this area")).toBeNull();
  });

  it("shows German texts in German", async () => {
    openConsole("/connections", { language: "de" });

    expect(await screen.findByRole("heading", { level: 1, name: "Meine Verbindungen" })).toBeDefined();
  });

  it("reads the gateway through the platform's fetch and refetches once per burst of gateway events", async () => {
    // An approver's overview reads what waits for them and what is stopped; this gateway answers neither.
    const { test, queryClient } = openConsole("", { permissions: ["mcp-gateway.approve_servers"] });
    const urls = () => test.requests.map((request) => new URL(request.url).pathname).toSorted();
    const answers = ["/api/mcp-gateway/v1/overview/pending", "/api/mcp-gateway/v1/overview/stopped"];

    expect(await screen.findByRole("heading", { level: 2, name: "What is waiting for me?" })).toBeDefined();
    await waitFor(() => expect(urls()).toEqual(answers));
    const otherSession = ["fundus-mcp-gateway", "ten_other", "usr_other", "me", "get"];
    queryClient.setQueryData(otherSession, { id: "usr_other" });

    act(() => void test.emit({ type: "platform.user_invited" }));
    act(() => {
      for (let call = 0; call < 20; call += 1) test.emit({ type: "mcp_gateway.server_approved" });
    });

    await waitFor(() => expect(urls()).toEqual([answers[0], answers[0], answers[1], answers[1]]));
    await new Promise((resolve) => setTimeout(resolve, eventRefetchDelayMs * 2));
    expect(test.requests).toHaveLength(4);
    expect(queryClient.getQueryState(otherSession)?.isInvalidated).toBe(false);
  });

  it("says when the gateway cannot be reached", async () => {
    openConsole("", { fetch: gatewayFetch(503), permissions: ["mcp-gateway.approve_servers"] });

    expect((await screen.findByRole("alert")).textContent).toContain("This answer could not be loaded");
  });
});
