import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IConnectionAuthorization } from "../interfaces/IConnectionAuthorization.ts";

/** The operation `toConnectionAuthorization` reads, for errors. */
const OPERATION = "POST /v1/connection-authorizations";

/** Whether a browser may be sent to the URL: HTTPS, or HTTP on loopback for development. */
function isNavigable(text: string): boolean {
  const url = URL.parse(text);
  if (url === null) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/**
 * The authorization of a `connection-authorizations` resource object; anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The authorization with the URL to send the person's browser to, or `internal` (`502`) for a malformed answer.
 */
export function toConnectionAuthorization(value: unknown): IResult<IConnectionAuthorization, ApiError> {
  const authorizationResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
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
    return err(jsonApi.malformedAnswer(OPERATION));
  }
  return ok({ id: authorization.id, serverId, authorizationUrl, expiresAt });
}
