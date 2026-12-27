/** The `_meta` keys of MCP 2026-07-28 the endpoint reads and writes. */
export const META_KEYS = {
  protocolVersion: "io.modelcontextprotocol/protocolVersion",
  clientCapabilities: "io.modelcontextprotocol/clientCapabilities",
  clientInfo: "io.modelcontextprotocol/clientInfo",
  serverInfo: "io.modelcontextprotocol/serverInfo",
  /** The gateway's own key: the servers whose items a list left out because their definitions could not be checked. */
  unavailableServers: "io.github.funduslabs/unavailableServers",
} as const;
