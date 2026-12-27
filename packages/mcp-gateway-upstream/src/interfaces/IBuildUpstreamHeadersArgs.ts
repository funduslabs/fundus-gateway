import type { ITraceContext } from "@fundusstack/server-sdk/http";
import type { ILegacyHeaders } from "./ILegacyHeaders.ts";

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
  /** For a legacy server: its version and session instead of `Mcp-Method`, `Mcp-Name` and `Mcp-Param-*`. */
  readonly legacy?: ILegacyHeaders;
}
