import type { IFailureMapper } from "./IFailureMapper.ts";
import type { IUpstreamError } from "./IUpstreamError.ts";

/** How the body of a response is read: the request's signal, where a body failure is kept, and how a rejection maps. */
export interface IBodyReading {
  /** The request's signal: the timeout and the caller's cancellation. */
  readonly signal: AbortSignal;
  /**
   * Why the body of an answer ended early (a size limit): the body stream
   * ends, and whoever reads it reports this error instead of what it read.
   */
  readonly failure: { readonly error?: IUpstreamError };
  /** Keeps why the body ended early in `failure`, unless it already holds an error. */
  readonly record: (error: IUpstreamError) => void;
  /** Maps a rejection while reading to its upstream error. */
  readonly fail: IFailureMapper;
}
