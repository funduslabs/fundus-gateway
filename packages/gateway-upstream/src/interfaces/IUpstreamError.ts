import type { IUpstreamErrorCode } from "./IUpstreamErrorCode.ts";

/**
 * Why a request of the upstream client failed, as a value: the error of
 * every `IResult` of the client. `internal` is a request the client cannot
 * build (a header or limit that is not allowed); every other failure has an
 * upstream code.
 */
export interface IUpstreamError {
  /** One of `UPSTREAM_ERROR_CODES`, or `internal`. */
  readonly code: IUpstreamErrorCode | "internal";
  /** What happened, for people; never repeats what the upstream server sent. */
  readonly detail: string;
  /** The HTTP status of the code: `502` for answers, `504` for silence, `499` for a cancelled request. */
  readonly status: number;
  /** Facts the MCP endpoint reports (`maxResponseBytes`, `timeoutMs`, the HTTP `status`); never credentials, arguments or results. */
  readonly details?: Readonly<Record<string, unknown>>;
  /** What caused the failure; never sent to a client. */
  readonly cause?: unknown;
}
