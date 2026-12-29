import { DEMO_FEATURES, PERMISSIONS, SLUG } from "@fundusstack/gateway-sdk/contracts";
import type { Language } from "@fundusstack/module-sdk";
import {
  createFakeUsageReceiver,
  createModulePagesRouter,
  createTestPlatform,
  type ICreateTestPlatformArgs,
  TestPlatformProvider,
  uncoveredRoutes,
} from "@fundusstack/module-sdk/fakes";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { Suspense, use, useState } from "react";
import module from "../../src/module.ts";
import { VIEW_DIRECTORY } from "../../src/constants/VIEW_DIRECTORY.ts";
import type { GatewayFixtures } from "./interfaces/GatewayFixtures.ts";
import type { IFakeGatewayOptions } from "./interfaces/IFakeGatewayOptions.ts";
import { gatewayHandlers } from "./services/gatewayHandlers.ts";

/** `parameters.route`: where a story opens the console, and as whom. */
export interface RouteParameter {
  /** Below `/gateway`, with search parameters. */
  readonly path: string;
  /** The permissions besides `gateway.use`, which every story's user holds. */
  readonly permissions: readonly string[];
  /** The user's language; English by default. */
  readonly language?: Language;
  /** The user's id; the test user's by default. The fake gateway answers as them. */
  readonly principal?: string;
  /** Modules of other products the platform registers besides the console, such as one that adds a server tab. */
  readonly modules?: readonly unknown[];
  /** What the platform says about demos; no demo by default. */
  readonly demoMode?: ICreateTestPlatformArgs["demoMode"];
}

/** The platform's answer in a demo: everything the gateway declares is off, and it wants to know who asks about it. */
export const inDemo = {
  status: "active",
  offFeatures: DEMO_FEATURES.map(({ name }) => `${SLUG}.${name}`),
  contactUrl: "https://example.com/contact",
  isContactReported: true,
} as const;

/** A person with `gateway.use` only: the catalog and their connections. */
export const businessUser: readonly string[] = [];

/** A security lead: every console permission and the directory's names. */
export const securityLead = [...Object.values(PERMISSIONS), VIEW_DIRECTORY];

/** Manages servers and virtual servers. */
export const manager = [PERMISSIONS.manageServers, VIEW_DIRECTORY];

/** Decides approvals and blocks servers. */
export const approver = [PERMISSIONS.approveServers, VIEW_DIRECTORY];

/** Reads the audit log and asks for or decides re-identifications. */
export const analyst = [
  PERMISSIONS.readAudit,
  PERMISSIONS.reidentifyAudit,
  PERMISSIONS.manageServers,
  VIEW_DIRECTORY,
];

/** The second person of a re-identification: reads the log and decides, nothing else. */
export const dataProtection = [PERMISSIONS.readAudit, PERMISSIONS.reidentifyAudit, VIEW_DIRECTORY];

/** What a route says about recordings of the screen. */
interface IRouteOptions {
  readonly staticData?: { readonly isNeverRecorded?: boolean };
}

/** The pages router of `RouteStory`, once it is created. */
function LoadedRouter({ created }: { readonly created: ReturnType<typeof createModulePagesRouter> }) {
  const { router, queryClient, test } = use(created);
  return (
    <TestPlatformProvider platform={test}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </TestPlatformProvider>
  );
}

/**
 * The console at `route`: the module configuration registered in a test
 * platform with the host's checks and mounted below `/gateway` as the
 * host mounts it (loaders, lazy pages, search parameters). The module tests
 * reach the test platform as `window.storyPlatform` (its toasts, requests
 * and permissions), read where the console is from `window.consoleLocation`,
 * move it to another path below `/gateway` with `window.consoleNavigate`,
 * request an action of its first page, as the host's menus do, with `window.consoleStart`,
 * read the usage events the console reported from `window.consoleUsage`,
 * ask `window.uncoveredConsoleRoutes` which of the console's routes no
 * story opens, and `window.neverRecordedRoutes` which are never recorded.
 */
function RouteStory({ route }: { readonly route: RouteParameter }) {
  const [platform] = useState(() => {
    const usageReceiver = createFakeUsageReceiver();
    Reflect.set(window, "consoleUsage", usageReceiver);
    const test = createTestPlatform({
      usageReceiver,
      module: { slug: SLUG, name: "Gateway", version: module.version },
      permissions: [PERMISSIONS.use, ...route.permissions],
      ...(route.language === undefined ? {} : { language: route.language }),
      ...(route.principal === undefined ? {} : { principal: { id: route.principal } }),
      ...(route.demoMode === undefined ? {} : { demoMode: route.demoMode }),
    });
    Reflect.set(window, "storyPlatform", test);
    for (const other of route.modules ?? []) void test.register(other);
    Reflect.set(window, "uncoveredConsoleRoutes", async (paths: readonly string[]) => {
      const { router } = await createModulePagesRouter({ module, permissions: [PERMISSIONS.use] });
      return uncoveredRoutes(router, paths);
    });
    Reflect.set(window, "neverRecordedRoutes", async () => {
      const { router } = await createModulePagesRouter({ module, permissions: [PERMISSIONS.use] });
      const routes = Object.values(router.routesById) as { fullPath: string; options: IRouteOptions }[];
      return routes
        .filter(({ options }) => options.staticData?.isNeverRecorded === true)
        .map(({ fullPath }) => fullPath);
    });
    return test;
  });
  const [created] = useState(() => {
    const pages = createModulePagesRouter({ module, name: "Gateway", path: route.path, platform });
    Reflect.set(window, "consoleLocation", async () => {
      const { location } = (await pages).router.state;
      return { pathname: location.pathname, search: location.search };
    });
    Reflect.set(window, "consoleNavigate", async (path: string) => {
      await (await pages).router.navigate({ to: `/gateway${path}` });
    });
    Reflect.set(window, "consoleStart", async (action: string) => {
      await (await pages).router.navigate({ to: "/gateway", search: { action } });
    });
    return pages;
  });
  return (
    <Suspense fallback={null}>
      <LoadedRouter created={created} />
    </Suspense>
  );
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

/**
 * The story of `route`, with a fake gateway of its own (`gatewayHandlers`)
 * that answers as the route's user.
 * @param route Where the story opens the console, and as whom.
 * @param fixtures What the fake gateway holds at the start; `gatewayFixtures` by default.
 * @param options The fake gateway's other options.
 * @returns The story.
 */
export function at(
  route: RouteParameter,
  fixtures?: GatewayFixtures,
  options: IFakeGatewayOptions = {},
): RouteStoryObj {
  const caller = route.principal === undefined ? {} : { caller: route.principal };
  const gateway = gatewayHandlers(fixtures, { ...options, ...caller });
  return { parameters: { route, mockApi: { handlers: { gateway } } } };
}
