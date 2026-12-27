import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import type { IClientSetupResource } from "../interfaces/IClientSetupResource.ts";

/**
 * The setup of each client: its config file, command and install link where the client has one.
 *
 * @param name - The name of the server in every client: the virtual server's slug.
 * @param mcpUrl - The absolute URL of the virtual server's MCP endpoint.
 * @returns The setups of Claude, Cursor, VS Code and a generic client.
 */
function clientsOf(name: string, mcpUrl: string): IClientSetupResource["attributes"]["clients"] {
  const http = { type: "http", url: mcpUrl };
  return {
    // Claude Code; Claude Desktop and claude.ai add the URL as a custom connector and have no install link.
    claude: {
      configPath: ".mcp.json",
      config: { mcpServers: { [name]: http } },
      command: `claude mcp add --transport http ${name} '${mcpUrl}'`,
      installUrl: null,
    },
    cursor: {
      configPath: "~/.cursor/mcp.json",
      config: { mcpServers: { [name]: { url: mcpUrl } } },
      command: null,
      installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?${new URLSearchParams({
        name,
        config: Buffer.from(JSON.stringify({ url: mcpUrl })).toString("base64"),
      })}`,
    },
    vscode: {
      configPath: ".vscode/mcp.json",
      config: { servers: { [name]: http } },
      command: `code --add-mcp '${JSON.stringify({ name, ...http })}'`,
      installUrl: `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name, ...http }))}`,
    },
    generic: {
      configPath: null,
      config: { mcpServers: { [name]: http } },
      command: null,
      installUrl: null,
    },
  };
}

/**
 * The `client-setups` resource of a virtual server at `mcpUrl`: the
 * configuration Claude, Cursor, VS Code and any other MCP client need to
 * connect, each with its config file, command and install link where the
 * client has one. Shell arguments are single-quoted: a slug
 * and a URL never hold a quote. The virtual server's slug names the
 * server in every client. Nothing in it is secret: clients find the
 * platform's authorization server through the `401` of the MCP URL.
 *
 * @param row - The virtual server.
 * @param mcpUrl - The absolute URL of the virtual server's MCP endpoint.
 * @returns The resource with the setup of Claude, Cursor, VS Code and a generic client.
 */
export function clientSetupResourceOf(row: IVirtualServerRow, mcpUrl: string): IClientSetupResource {
  return {
    type: "client-setups",
    id: row.id,
    attributes: {
      name: row.name,
      slug: row.slug,
      mcpUrl,
      clients: clientsOf(row.slug, mcpUrl),
    },
  };
}
