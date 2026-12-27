import type { IServiceProcess } from "@fundusstack/testing-sdk/environment";

/** An MCP message a principal sends to a virtual server through the fake platform's proxy. */
export interface McpSendInput {
  /** The principal's name in the scenario. */
  readonly name: string;
  /** Path below `/api/mcp-gateway`, e.g. `/v1/mcp/support`, with `{name}` values not yet filled in. */
  readonly path: string;
  /** The body as sent, with `{name}` values not yet filled in. */
  readonly body: string;
  /** Headers that replace the ones derived from the body; `{name}` values are filled in. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Headers left out. */
  readonly without?: readonly string[];
  /** The application the principal's token was issued to, remembered under this name; the token's `act`. */
  readonly application?: string;
  /** Straight to the gateway with a product JWT the fake platform mints, skipping the proxy's checks. */
  readonly direct?: boolean;
  /** With `direct`, the gateway container it goes to; the scenario's target when absent. */
  readonly service?: IServiceProcess;
  /** Closes the request through the proxy, as a client that goes away. */
  readonly signal?: AbortSignal;
  /** In the name of an invented person of a demo: the message arrives completely only once it settles. */
  readonly holdBack?: Promise<void>;
}
