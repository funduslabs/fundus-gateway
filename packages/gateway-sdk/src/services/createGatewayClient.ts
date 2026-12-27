import createClient from "openapi-fetch";
import { createGatewayResources } from "./createGatewayResources.ts";
import { createTransportFetch } from "./createTransportFetch.ts";
import { gatewayOrigin } from "./gatewayOrigin.ts";
import type { IGatewayClient } from "../interfaces/IGatewayClient.ts";
import type { ICreateGatewayClientArgs } from "../interfaces/ICreateGatewayClientArgs.ts";
import type { paths } from "../generated/v1.ts";

/** The base URL of a client whose tenant URL was refused; its `fetch` answers every request with the refusal. */
const REFUSED_BASE_URL = "https://tenant.invalid";

/**
 * Creates a client of the gateway API with the transport chosen here: `moduleFetch(usePlatform().fetch)` in the browser or
 * `bearerToken(token)` for automation. Requests go to
 * `<tenantUrl>/api/gateway/v1`, through the platform proxy. Every
 * method returns an `IResult` whose error is an `IApiError`; a tenant URL
 * that is refused (`bad_request`, or `forbidden` for another origin than a
 * module's page) fails every request with that error.
 *
 * @param input - The tenant URL, the transport and the `fetch`.
 * @returns The client.
 */
export function createGatewayClient(input: ICreateGatewayClientArgs): IGatewayClient {
  const origin = gatewayOrigin(input.tenantUrl, input.transport);
  const fetch = createTransportFetch({
    origin,
    transport: input.transport,
    ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
  });
  const api = createClient<paths>({ baseUrl: origin.isOk ? origin.value : REFUSED_BASE_URL, fetch });
  return createGatewayResources(api, origin);
}
