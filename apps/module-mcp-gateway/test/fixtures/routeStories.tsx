import { permissions, slug } from "@fundusstack/mcp-gateway-contracts";
import type { Language } from "@fundusstack/module-sdk";
import {
  createModulePagesRouter,
  createTestPlatform,
  ModuleRouteStory,
  uncoveredRoutes,
} from "@fundusstack/module-sdk/testing";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import module from "../../src/module.ts";
import { viewDirectory } from "../../src/constants/viewDirectory.ts";
import { gatewayHandlers } from "./services/gatewayHandlers.ts";

/** `parameters.route`: where a story opens the console, and as whom. */
export interface RouteParameter {
  /** Below `/mcp-gateway`, with search parameters. */
  readonly path: string;
  /** The permissions besides `mcp-gateway.use`, which every story's user holds. */
  readonly permissions: readonly string[];
  /** The user's language; English by default. */
  readonly language?: Language;
}

/** A person with `mcp-gateway.use` only: the catalog and their connections. */
export const businessUser: readonly string[] = [];

/** A security lead: every console permission and the directory's names. */
export const securityLead = [...Object.values(permissions), viewDirectory];

/** Manages servers and virtual servers. */
export const manager = [permissions.manageServers, viewDirectory];

/** Decides approvals and blocks servers. */
export const approver = [permissions.approveServers, viewDirectory];

/** Reads the audit log and asks for or decides re-identifications. */
export const analyst = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.manageServers,
  viewDirectory,
];

/**
 * The console at `route`: the module configuration registered in a test
 * platform with the host's checks and mounted below `/mcp-gateway` as the
 * host mounts it (loaders, lazy pages, search parameters). The module tests
 * reach the test platform as `window.storyPlatform` (its toasts, requests
 * and permissions), and ask `window.uncoveredConsoleRoutes` which of the
 * console's routes no story opens.
 */
function RouteStory({ route }: { readonly route: RouteParameter }) {
  const [platform] = useState(() => {
    const test = createTestPlatform({
      module: { slug, name: "MCP Gateway", version: module.version },
      permissions: [permissions.use, ...route.permissions],
      ...(route.language === undefined ? {} : { language: route.language }),
    });
    Reflect.set(window, "storyPlatform", test);
    Reflect.set(window, "uncoveredConsoleRoutes", async (paths: readonly string[]) => {
      const { router } = await createModulePagesRouter({ module, permissions: [permissions.use] });
      return uncoveredRoutes(router, paths);
    });
    return test;
  });
  return <ModuleRouteStory module={module} name="MCP Gateway" path={route.path} platform={platform} />;
}

/**
 * What every route story shares. Each route has its stories in the
 * `*.stories.tsx` next to the file that defines it, titled `Routes/<route>`;
 * `test/stories.spec.ts` opens every one, and `scripts/checkMissingTests.ts`
 * fails for a route without stories or a module test that opens them.
 */
export const routeMeta = {
  parameters: { layout: "fullscreen" },
  render: (_args, { parameters }) => <RouteStory route={parameters["route"] as RouteParameter} />,
} satisfies Meta;

export type RouteStoryObj = StoryObj<typeof routeMeta>;

/** The story of `route`, with a fake gateway of its own (`gatewayHandlers`). */
export function at(route: RouteParameter): RouteStoryObj {
  return { parameters: { route, mockApi: { handlers: { gateway: gatewayHandlers() } } } };
}
