import type { IResult } from "@fundusstack/core";
import type { ApiError, RequestOptions } from "@fundusstack/api-client";
import type { ITemplate } from "./ITemplate.ts";

/** The catalog templates of the installation, `/v1/templates`: read with `mcp-gateway.manage_servers`. */
export interface ITemplatesResource {
  /** `GET /v1/templates`: the whole catalog, ordered by vendor and name, read page by page. */
  readonly list: (options?: RequestOptions) => Promise<IResult<readonly ITemplate[], ApiError>>;
  /** `GET /v1/templates/{id}`: one template; `404` when the catalog does not have it. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<ITemplate, ApiError>>;
}
