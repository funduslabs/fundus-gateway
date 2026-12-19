import type { IGatewayApi } from "./IGatewayApi.ts";

/** What one page of the recommended permissions of a server is read with. */
export interface IReadRecommendedPermissionsPageArgs {
  /** The `openapi-fetch` client the request is sent with. */
  readonly api: IGatewayApi;
  /** The id of the server, checked. */
  readonly serverId: string;
  /** The cursor of the page; `undefined` for the first page. */
  readonly after: string | undefined;
  /** The signal that cancels the request. */
  readonly signal: AbortSignal | undefined;
  /** The `ETag`s of the pages read so far; the page adds its own. */
  readonly etags: Set<string | null>;
}
