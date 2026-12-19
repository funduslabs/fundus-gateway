import type { Meta } from "@storybook/react-vite";
import { at, businessUser, routeMeta } from "../../test/fixtures/routeStories.tsx";

/** `catalogRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Catalog" } satisfies Meta;

export default meta;

/** The catalog of a person with `mcp-gateway.use` only. */
export const Catalog = at({ path: "/catalog", permissions: businessUser });
