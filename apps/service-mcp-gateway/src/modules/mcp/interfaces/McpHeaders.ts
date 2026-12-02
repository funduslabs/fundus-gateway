/** The protocol headers of an MCP request, read before its body (ADR 0002 §2.2). */
export interface McpHeaders {
  /** `MCP-Protocol-Version`, a supported one. */
  readonly protocolVersion: string;
  /** `Mcp-Method`, a method the endpoint serves, when sent. */
  readonly method?: string;
  /** `Mcp-Name`, decoded; `null` when it was sent but its encoded bytes are not UTF-8. */
  readonly name?: string | null;
  /**
   * The `Mcp-Param-*` headers by the name after the prefix, in lower case,
   * decoded; `null` for one whose encoded bytes are not UTF-8. `tools/call`
   * compares them with the arguments its pinned input schema annotates.
   */
  readonly params: Readonly<Record<string, string | null>>;
}
