import type { UPSTREAM_ERROR_CODES } from "../constants/UPSTREAM_ERROR_CODES.ts";

/** One of `UPSTREAM_ERROR_CODES`. */
export type IUpstreamErrorCode =
  typeof UPSTREAM_ERROR_CODES extends Readonly<Record<string, infer TCode>> ? TCode : never;
