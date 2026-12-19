import type { IStandardSchema, IType } from "@fundusstack/module-sdk";
import type { IServerTabMeta } from "./IServerTabMeta.ts";
import type { IServerTabsProps } from "./IServerTabsProps.ts";

/** The type of {@link serverTabs}: the extension point `mcp-gateway.server.tabs`. */
export interface IServerTabsExtensionPoint {
  /** The id of the extension point. */
  readonly id: "mcp-gateway.server.tabs";
  /** The version of its contract. */
  readonly version: 1;
  /** Its plugins are components. */
  readonly kind: "component";
  /** Any number of modules may add a plugin. */
  readonly isMultiple: true;
  /** What the extension point is for. */
  readonly description: "Tabs on the page of an MCP server, after the gateway's own tabs.";
  /** The schema of a plugin's `meta`, its tab label. */
  readonly meta: IStandardSchema<IServerTabMeta, IServerTabMeta>;
  /** The props a plugin receives. */
  readonly props: IType<IServerTabsProps>;
}
