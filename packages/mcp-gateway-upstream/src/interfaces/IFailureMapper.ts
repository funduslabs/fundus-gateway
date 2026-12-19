import type { IUpstreamError } from "./IUpstreamError.ts";

/** Turns what a request failed with (a broken stream, an abort) into its upstream error. */
export interface IFailureMapper {
  (thrown: unknown): IUpstreamError;
}
