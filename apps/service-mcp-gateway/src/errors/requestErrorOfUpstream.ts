import type { IUpstreamError } from "@fundusstack/mcp-gateway-upstream";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The `IRequestError` of a failed request of the upstream client: its code
 * and detail with the error as the cause; a request the client could not
 * build is `500` `internal`.
 * @param error - The error of the upstream client.
 * @returns The error.
 */
export function requestErrorOfUpstream(error: IUpstreamError): IRequestError {
  if (error.code === "internal") {
    return { code: "internal", detail: "The request could not be completed.", cause: error };
  }
  return { code: error.code, detail: error.detail, cause: error };
}
