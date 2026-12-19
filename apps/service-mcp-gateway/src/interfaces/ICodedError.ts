import type { IMcpError } from "./IMcpError.ts";

/** The parts of the `RequestError` behind an `HTTPError` that the JSON-RPC error repeats. */
export interface ICodedError {
  /** The error's code, repeated as `data.reason`. */
  readonly code: string;
  /** What happened, for people; empty when the error carries no text. */
  readonly detail: string;
  /** The JSON-RPC code and `data` of an `McpError`; absent for the error of a stack package. */
  readonly jsonRpc?: IMcpError["jsonRpc"];
}
