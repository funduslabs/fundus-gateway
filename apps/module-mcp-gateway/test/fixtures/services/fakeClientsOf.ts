import type { IClientSetup } from "@fundusstack/mcp-gateway-sdk";

/** Base64 of a text's UTF-8. */
function base64Of(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(""));
}

/**
 * The clients of the setup of the virtual server `slug` at `mcpUrl`, as the gateway builds them.
 * @param slug The virtual server's slug.
 * @param mcpUrl The virtual server's MCP URL.
 * @returns The setup of each client.
 */
export function fakeClientsOf(slug: string, mcpUrl: string): IClientSetup["clients"] {
  const http = { type: "http", url: mcpUrl };
  const vscodeServer = JSON.stringify({ name: slug, ...http });
  return {
    claude: {
      configPath: ".mcp.json",
      config: { mcpServers: { [slug]: http } },
      command: `claude mcp add --transport http ${slug} '${mcpUrl}'`,
      installUrl: null,
    },
    cursor: {
      configPath: "~/.cursor/mcp.json",
      config: { mcpServers: { [slug]: { url: mcpUrl } } },
      command: null,
      installUrl: `cursor://anysphere.cursor-deeplink/mcp/install?${new URLSearchParams({
        name: slug,
        config: base64Of(JSON.stringify({ url: mcpUrl })),
      })}`,
    },
    vscode: {
      configPath: ".vscode/mcp.json",
      config: { servers: { [slug]: http } },
      command: `code --add-mcp '${vscodeServer}'`,
      installUrl: `vscode:mcp/install?${encodeURIComponent(vscodeServer)}`,
    },
    generic: { configPath: null, config: { mcpServers: { [slug]: http } }, command: null, installUrl: null },
  };
}
