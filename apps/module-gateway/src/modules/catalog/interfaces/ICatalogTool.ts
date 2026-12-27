import type { ICatalogVirtualServer } from "@fundusstack/gateway-sdk";

/** A tool of the catalog. */
export type ICatalogTool = Readonly<ICatalogVirtualServer["tools"][number]>;
