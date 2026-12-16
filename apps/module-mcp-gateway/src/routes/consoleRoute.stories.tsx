import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Language } from "@fundusstack/module-sdk";
import { ModuleRouteStory } from "@fundusstack/module-sdk/testing";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../components/PrincipalName.tsx";
import module from "../module.ts";
import { fixtureId } from "../constants/gatewayFixtures.ts";
import { gatewayHandlers } from "../constants/gatewayHandlers.ts";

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
const businessUser: readonly string[] = [];

/** A security lead: every console permission and the directory's names. */
const securityLead = [...Object.values(permissions), viewDirectory];

/** Manages servers and virtual servers. */
const manager = [permissions.manageServers, viewDirectory];

/** Decides approvals and blocks servers. */
const approver = [permissions.approveServers, viewDirectory];

/** Reads the audit log and asks for or decides re-identifications. */
const analyst = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.manageServers,
  viewDirectory,
];

/**
 * Every page of the module configuration, registered in a test platform
 * with the host's checks and mounted below `/mcp-gateway` as the host
 * mounts it (loaders, lazy pages, search parameters), with a fake
 * gateway of its own through MSW. An end-to-end test opens one with
 * `iframe.html?id=routes--<story>`; `module.test.tsx` keeps one story
 * per route.
 */
const meta = {
  title: "Routes",
  parameters: { layout: "fullscreen" },
  render: (_, { parameters }) => {
    const { path, permissions: granted, language } = parameters["route"] as RouteParameter;
    return (
      <ModuleRouteStory
        module={module}
        name="MCP Gateway"
        path={path}
        permissions={[permissions.use, ...granted]}
        {...(language === undefined ? {} : { language })}
      />
    );
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The story of `route`, with a fake gateway of its own. */
function at(route: RouteParameter): Story {
  return { parameters: { route, mockApi: { handlers: { gateway: gatewayHandlers() } } } };
}

export const Overview = at({ path: "", permissions: securityLead });
export const Catalog = at({ path: "/catalog", permissions: businessUser });
export const CatalogVirtualServer = at({
  path: `/catalog/${fixtureId("vsr", 1)}`,
  permissions: businessUser,
});
export const Connections = at({ path: "/connections", permissions: businessUser });
export const Servers = at({ path: "/servers", permissions: manager });
export const RegisterServer = at({ path: "/servers/new", permissions: manager });
export const Server = at({ path: `/servers/${fixtureId("srv", 2)}`, permissions: [...manager, ...approver] });
export const Approvals = at({ path: "/approvals", permissions: approver });
export const Approval = at({ path: `/approvals/${fixtureId("apv", 1)}`, permissions: approver });
export const VirtualServers = at({ path: "/virtual-servers", permissions: manager });
export const NewVirtualServer = at({ path: "/virtual-servers/new", permissions: manager });
export const VirtualServer = at({ path: `/virtual-servers/${fixtureId("vsr", 1)}`, permissions: manager });
export const EditVirtualServer = at({
  path: `/virtual-servers/${fixtureId("vsr", 1)}/edit`,
  permissions: manager,
});
export const Access = at({ path: "/access", permissions: securityLead });
export const ServerAccess = at({ path: `/access/servers/${fixtureId("srv", 1)}`, permissions: securityLead });
export const SubjectAccess = at({
  path: `/access/subjects/user/${fixtureId("usr", 2)}`,
  permissions: securityLead,
});
export const KillSwitches = at({
  path: "/kill-switches",
  permissions: [permissions.useKillSwitch, viewDirectory],
});
export const Audit = at({ path: "/audit", permissions: analyst });
export const Reidentifications = at({ path: "/audit/reidentifications", permissions: analyst });
export const Reidentification = at({
  path: `/audit/reidentifications/${fixtureId("rid", 1)}`,
  permissions: analyst,
});

/** The overview's link to what is blocked. */
export const BlockedServers = at({ path: "/servers?status=blocked", permissions: [...manager, ...approver] });

/** The overview's link to the blocked calls. */
export const DeniedCalls = at({ path: "/audit?decision=denied", permissions: analyst });

/** Back from the target system with the Jira account connected. */
export const ConnectionConnected = at({
  path: `/connections?connected=${fixtureId("srv", 1)}`,
  permissions: businessUser,
});

/** The overview in German, with the texts `defineRoutes` loads lazily. */
export const OverviewGerman = at({ path: "", permissions: securityLead, language: "de" });
