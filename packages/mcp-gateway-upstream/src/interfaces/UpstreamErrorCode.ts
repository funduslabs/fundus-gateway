import type { upstreamErrorCodes } from "../constants/upstreamErrorCodes.ts";

/** One of `upstreamErrorCodes`. */
export type UpstreamErrorCode = (typeof upstreamErrorCodes)[keyof typeof upstreamErrorCodes];
