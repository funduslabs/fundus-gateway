/** The virtual server whose client setup is shown. */
export interface IClientSetupSectionProps {
  /** The id of the virtual server. */
  readonly virtualServerId: string;
  /** The MCP URL of the catalog's virtual server, shown even when the setup cannot be read. */
  readonly mcpUrl: string;
}
