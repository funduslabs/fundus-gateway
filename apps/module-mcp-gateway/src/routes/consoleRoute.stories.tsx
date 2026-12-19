import type { Meta } from "@storybook/react-vite";
import { at, routeMeta, securityLead } from "../../test/fixtures/routeStories.tsx";

/** `consoleRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Console" } satisfies Meta;

export default meta;

/** The overview in German, with the texts the layout loads lazily. */
export const German = at({ path: "", permissions: securityLead, language: "de" });
