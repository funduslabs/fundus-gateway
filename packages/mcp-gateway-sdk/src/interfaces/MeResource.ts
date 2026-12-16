import type { RequestOptions } from "@fundusstack/api-client";
import type { Caller } from "./Caller.ts";

/** The caller, `/v1/me` (`mcp-gateway.use`). */
export interface MeResource {
  /** `GET /v1/me`. */
  readonly get: (options?: RequestOptions) => Promise<Caller>;
}
