import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { ITemplate } from "./ITemplate.ts";

/** The catalog templates of the installation, `/v1/templates`: read with `mcp-gateway.manage_servers`. */
export interface ITemplatesResource {
  /** `GET /v1/templates`: the whole catalog, ordered by vendor and name, read page by page. */
  readonly list: (options?: IRequestSettings) => Promise<IResult<readonly ITemplate[], IApiError>>;
  /** `GET /v1/templates/{id}`: one template; `404` when the catalog does not have it. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<ITemplate, IApiError>>;
}
