import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { gatewayError } from "../errors/gatewayError.ts";

/** The id of a resource of the gateway: a UUIDv7 in lowercase. */
const RESOURCE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/**
 * The id, when it is the id of a resource of the gateway; anything else is
 * refused before a request is sent.
 *
 * @param id - The id the caller passed.
 * @param what - The resource, for the error: `a server`.
 * @returns The id, or `bad_request` (`400`).
 */
export function requireResourceId(id: string, what: string): IResult<string, IApiError> {
  if (!RESOURCE_ID.test(id))
    return err(gatewayError("bad_request", `${JSON.stringify(id)} is not the id of ${what}.`));
  return ok(id);
}
