/** The `meta` of a plugin of the extension point `mcp-gateway.server.tabs` (`serverTabs`). */
export interface IServerTabMeta {
  /** The label of the tab in every language of the platform. */
  readonly label: { readonly en: string; readonly de: string };
}
