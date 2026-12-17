import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { ConnectionAuthorization } from "../interfaces/ConnectionAuthorization.ts";

/** The operation `toConnectionAuthorization` reads, for errors. */
const operation = "POST /v1/connection-authorizations";

/** Whether a browser may be sent to the URL: HTTPS, or HTTP on loopback for development. */
function isNavigable(text: string): boolean {
  const url = URL.parse(text);
  if (url === null) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** The authorization of a `connection-authorizations` resource object; anything else is a malformed answer. */
export function toConnectionAuthorization(value: unknown): IResult<ConnectionAuthorization, ApiError> {
  const authorizationResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "connection-authorizations",
  });
  if (!authorizationResource.isOk) return authorizationResource;
  const authorization = authorizationResource.value;
  const { serverId, authorizationUrl, expiresAt } = authorization;
  if (
    typeof serverId !== "string" ||
    typeof authorizationUrl !== "string" ||
    !isNavigable(authorizationUrl) ||
    typeof expiresAt !== "string" ||
    Number.isNaN(Date.parse(expiresAt))
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ id: authorization.id as string, serverId, authorizationUrl, expiresAt });
}
