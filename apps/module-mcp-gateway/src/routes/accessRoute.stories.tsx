import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";

/** `accessRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Access" } satisfies Meta;

export default meta;

/** Who may call which server. */
export const Access = at({ path: "/access", permissions: securityLead });

/** A manager who may not read the directory: the lookup takes an id. */
export const WithoutDirectory = at({ path: "/access", permissions: [permissions.manageServers] });

/** An auditor: what enforcement would have blocked, without the lookup. */
export const Auditor = at({ path: "/access", permissions: [permissions.readAudit] });
