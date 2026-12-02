import type { upstreamErrorCodes } from "../upstreamErrorCodes.ts";

/** One of `upstreamErrorCodes`. */
export type UpstreamErrorCode = (typeof upstreamErrorCodes)[keyof typeof upstreamErrorCodes];
