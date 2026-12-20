import type { ApiError } from "@fundusstack/api-client";
import { attempt, err, type IResult, ok } from "@fundusstack/core";
import { gatewayError } from "../errors/gatewayError.ts";
import { isApiErrorCode } from "./isApiErrorCode.ts";
import type { IBearerTokenTransport } from "../interfaces/IBearerTokenTransport.ts";

/**
 * The transport of automation: an access token the platform issued to a
 * service account or an OAuth client for the gateway, sent as
 * `Authorization: Bearer` to the tenant origin. Pass a function to read a token that
 * changes (one from a secret store, say); it is called before every
 * request, and a request whose token it cannot give fails with its error.
 *
 * @param token - The token, or a function that reads it.
 * @returns The transport, or `bad_request` (`400`) for an empty token.
 */
export function bearerToken(
  token: string | (() => string | Promise<string>),
): IResult<IBearerTokenTransport, ApiError> {
  if (typeof token === "string") {
    if (token === "") return err(gatewayError("bad_request", "The bearer token is empty."));
    return ok({ token: async () => ok(token) });
  }
  return ok({
    token: async () => {
      // The caller's function may throw or reject instead of returning a token.
      const read = await attempt(token);
      return read.isOk ? ok(read.value) : err(failureOfToken(read.error));
    },
  });
}

/** The error of a token that could not be read: its code and status when it has them, else `unauthenticated`. */
function failureOfToken(error: unknown): ApiError {
  if (error instanceof Error && "code" in error && isApiErrorCode(error.code)) {
    const coded = gatewayError(error.code, error.message);
    const status = "status" in error && typeof error.status === "number" ? error.status : coded.status;
    return { ...coded, status, cause: error };
  }
  return { ...gatewayError("unauthenticated", "The bearer token could not be read."), cause: error };
}
