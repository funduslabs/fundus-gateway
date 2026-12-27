import type { IApiError, IRequestSettings } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import type { ITourPlace } from "./ITourPlace.ts";
import type { ITourWrite } from "./ITourWrite.ts";
import type { IVersionedTour } from "./IVersionedTour.ts";

/** How far the caller got in the guided tour of the console, `/v1/me/tour` (`mcp-gateway.use`, only people). */
export interface ITourResource {
  /** `GET /v1/me/tour`; `not_started` for whoever never took it. */
  readonly get: (options?: IRequestSettings) => Promise<IResult<IVersionedTour, IApiError>>;
  /** `PATCH /v1/me/tour`: stores where the caller stands from now on; `id` is the caller's. */
  readonly update: (
    id: string,
    place: ITourPlace,
    options: ITourWrite,
  ) => Promise<IResult<IVersionedTour, IApiError>>;
}
