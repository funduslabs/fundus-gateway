/** Props of a plugin of the extension point `mcp-gateway.server.tabs` (`serverTabs`). */
export interface IServerTabsProps {
  /** Id of the server the page shows (`srv_…`); it belongs to the current tenant. */
  readonly serverId: string;
}
