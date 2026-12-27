import { type IApiError, type IFetchFunction, toErrorResponse } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IBearerTokenTransport } from "../interfaces/IBearerTokenTransport.ts";
import type { ICreateTransportFetchArgs } from "../interfaces/ICreateTransportFetchArgs.ts";
import { gatewayError } from "../errors/gatewayError.ts";
import { jsonApi } from "./jsonApi.ts";

/** A token as it may stand in an `Authorization` header: visible ASCII, no spaces. */
const TOKEN = /^[\x21-\x7e]+$/u;

/**
 * The `fetch` of a gateway client, on `reach` of `@fundusstack/platform-sdk/api`
 * (no redirects; unreachable is `unavailable`). Every request must go to the
 * client's origin; with `moduleFetch` the request goes through the module's
 * `fetch`, which carries the session; with `bearerToken` it carries
 * `Authorization: Bearer` with the transport's current token and never with
 * the browser's cookies. A request it cannot send (another origin, no
 * usable token, a refused origin) is answered with an error document
 * (`toErrorResponse`), so the client reads its failure like an error answer.
 *
 * @param input - The origin, or why there is none, the transport and the `fetch`.
 * @returns The `fetch`.
 */
export function createTransportFetch(input: ICreateTransportFetchArgs): IFetchFunction {
  const { transport } = input;
  if (!input.origin.isOk) return refuseEvery(input.origin.error);
  const origin = input.origin.value;
  /** Refuses a request for another origin than the client's. */
  const requireOrigin = (request: Request): IResult<Request, IApiError> => {
    if (new URL(request.url).origin !== origin) {
      return err(
        gatewayError("forbidden", `The client reaches only ${origin}, not ${new URL(request.url).origin}.`),
      );
    }
    return ok(request);
  };
  if ("fetch" in transport) {
    const sendThroughModule = jsonApi.reach(transport.fetch);
    return async (request) => {
      const checked = requireOrigin(request);
      return checked.isOk ? sendThroughModule(checked.value) : toErrorResponse(checked.error);
    };
  }
  const send = jsonApi.reach(input.fetch);
  return async (request) => {
    const checked = requireOrigin(request);
    if (!checked.isOk) return toErrorResponse(checked.error);
    const token = await tokenOf(transport);
    if (!token.isOk) return toErrorResponse(token.error);
    const headers = new Headers(request.headers);
    headers.set("authorization", `Bearer ${token.value}`);
    // Only the token authenticates: a session cookie of the same origin would win at the proxy.
    return send(new Request(request, { headers, credentials: "omit" }));
  };
}

/** A `fetch` that answers every request with the same error. */
function refuseEvery(error: IApiError): IFetchFunction {
  return async () => toErrorResponse(error);
}

/** The transport's current token; one that cannot stand in a header is refused. */
async function tokenOf(transport: IBearerTokenTransport): Promise<IResult<string, IApiError>> {
  const token = await transport.token();
  if (!token.isOk) return token;
  if (typeof token.value !== "string" || !TOKEN.test(token.value)) {
    return err(gatewayError("unauthenticated", "The transport's token is empty or not a bearer token."));
  }
  return token;
}
