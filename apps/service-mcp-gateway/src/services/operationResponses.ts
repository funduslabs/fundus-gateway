import { type IResponseDefinition, respondToOperation, toHttpError } from "@fundusstack/server-sdk/http";
import type { Middleware } from "nitro/h3";
import { readApplicationContext } from "./readApplicationContext.ts";
import { withSparseFieldsets } from "./withSparseFieldsets.ts";

/**
 * The last route middleware of every operation: `406` when `Accept` rules
 * out the successful response, then the handler's `OperationResult`
 * written as the response (media type, headers, `ETag`), validated against
 * `responses` when `http.shouldValidateResponses` is on (the test
 * configuration). `responses` repeats the successful responses of
 * `defineRouteMeta` with their zod schemas. The `fields[<type>]` of a
 * `GET` trim the written document afterwards (`withSparseFieldsets`), so
 * the whole resource is validated and its `ETag` stays that of the whole
 * resource.
 *
 * @param responses - The successful responses of the operation by status, with their zod schemas.
 * @returns The route middleware.
 */
export function operationResponses(responses: Readonly<Record<string, IResponseDefinition>>): Middleware {
  return async (event, next) => {
    const result = await respondToOperation(event, next, {
      responses,
      applicationOf: readApplicationContext,
    });
    if (!result.isOk) return toHttpError(result.error);
    const response = result.value;
    return event.req.method === "GET" ? withSparseFieldsets(event, response) : response;
  };
}
