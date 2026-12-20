import type { ITraceContext } from "@fundusstack/server";

/** Input of `buildUpstreamHeaders`. */
export interface IBuildUpstreamHeadersArgs {
  /** The JSON-RPC method (`Mcp-Method`). */
  readonly method: string;
  /** The upstream name of the item (`Mcp-Name`), for calls. */
  readonly name?: string;
  /** `Mcp-Param-*` values by name. */
  readonly paramHeaders?: Readonly<Record<string, string>>;
  /** The caller's credential headers. */
  readonly credentialHeaders?: Readonly<Record<string, string>>;
  /** The caller's trace. */
  readonly trace?: ITraceContext;
}
