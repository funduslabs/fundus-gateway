import type { IGatewayApi } from "./IGatewayApi.ts";
import type { IWouldBeDenialsFilter } from "./IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsSummary } from "./IWouldBeDenialsSummary.ts";

/** What one page of the would-be denials is read with. */
export interface IReadWouldBeDenialsPageArgs {
  /** The `openapi-fetch` client the request is sent with. */
  readonly api: IGatewayApi;
  /** The filter of the caller. */
  readonly filter: IWouldBeDenialsFilter | undefined;
  /** The range the first page fixed; `undefined` for the first page. */
  readonly range: IWouldBeDenialsSummary | undefined;
  /** The cursor of the page; `undefined` for the first page. */
  readonly after: string | undefined;
  /** The signal that cancels the request. */
  readonly signal: AbortSignal | undefined;
}
