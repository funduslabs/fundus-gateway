import type { Caller } from "./Caller.ts";
import type { RequestOptions } from "./RequestOptions.ts";

/** The caller, `/v1/me` (`mcp_gateway.use`). */
export interface MeResource {
  /** `GET /v1/me`. */
  readonly get: (options?: RequestOptions) => Promise<Caller>;
}
