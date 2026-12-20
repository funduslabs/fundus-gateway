import type { IResult } from "@fundusstack/core";
import type { IApiError, IRequestSettings } from "@fundusstack/api-client";
import type { ICaller } from "./ICaller.ts";

/** The caller, `/v1/me` (`mcp-gateway.use`). */
export interface IMeResource {
  /** `GET /v1/me`. */
  readonly get: (options?: IRequestSettings) => Promise<IResult<ICaller, IApiError>>;
}
