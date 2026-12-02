/** A `tools/call` as the gateway sends it upstream, already translated to the upstream name (ADR 0002 §6.2). */
export interface ToolCall {
  /** The upstream name of the tool (`Mcp-Name`). */
  readonly name: string;
  /** The tool's arguments. */
  readonly arguments?: Readonly<Record<string, unknown>>;
  /** Headers mirroring arguments annotated with `x-mcp-header`, by name without the `Mcp-Param-` prefix. */
  readonly paramHeaders?: Readonly<Record<string, string>>;
  /** Capabilities the gateway will relay (ADR 0002 §5.1); none when absent. */
  readonly clientCapabilities?: Readonly<Record<string, unknown>>;
  /** The client's progress token, kept on the upstream request. */
  readonly progressToken?: string | number;
  /** On a retry of a multi-round-trip request: the upstream server's `requestState`. */
  readonly requestState?: string;
  /** On a retry: the answers to the upstream server's input requests. */
  readonly inputResponses?: Readonly<Record<string, unknown>>;
  /** Called with the `params` of every `notifications/progress` on the response stream. */
  readonly onProgress?: (params: Record<string, unknown>) => void;
}
