import type { IUpstreamError } from "./IUpstreamError.ts";

/** Input of `upstreamError`. */
export interface IUpstreamErrorArgs {
  /** One of `UPSTREAM_ERROR_CODES`, or `internal` for a request the client cannot build. */
  readonly code: IUpstreamError["code"];
  /** What happened, for people; never what the upstream server sent. */
  readonly detail: string;
  /** Facts the MCP endpoint reports, such as `maxResponseBytes` or the HTTP `status`. */
  readonly details?: Readonly<Record<string, unknown>> | undefined;
  /** What caused the failure; never sent to a client. */
  readonly cause?: unknown;
}
