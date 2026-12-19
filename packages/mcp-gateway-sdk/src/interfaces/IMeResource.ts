import type { IResult } from "@fundusstack/core";
import type { ApiError, RequestOptions } from "@fundusstack/api-client";
import type { ICaller } from "./ICaller.ts";

/** The caller, `/v1/me` (`mcp-gateway.use`). */
export interface IMeResource {
  /** `GET /v1/me`. */
  readonly get: (options?: RequestOptions) => Promise<IResult<ICaller, ApiError>>;
}
