import createClient from "openapi-fetch";
import { createGatewayResources } from "./http/createGatewayResources.ts";
import { createTransportFetch } from "./http/createTransportFetch.ts";
import { gatewayOrigin } from "./http/gatewayOrigin.ts";
import type { McpGatewayClient } from "./interfaces/McpGatewayClient.ts";
import type { McpGatewayClientInput } from "./interfaces/McpGatewayClientInput.ts";
import type { paths } from "./openapi/v1.ts";

/** The base URL of a client whose tenant URL was refused; its `fetch` answers every request with the refusal. */
const REFUSED_BASE_URL = "https://tenant.invalid";

/**
 * Creates a client of the gateway API with the transport chosen here: `moduleFetch(usePlatform().fetch)` in the browser or
 * `bearerToken(token)` for automation. Requests go to
 * `<tenantUrl>/api/mcp-gateway/v1`, through the platform proxy. Every
 * method returns an `IResult` whose error is an `ApiError`; a tenant URL
 * that is refused (`bad_request`, or `forbidden` for another origin than a
 * module's page) fails every request with that error.
 *
 * @param input - The tenant URL, the transport and the `fetch`.
 * @returns The client.
 */
export function createMcpGatewayClient(input: McpGatewayClientInput): McpGatewayClient {
  const origin = gatewayOrigin(input.tenantUrl, input.transport);
  const fetch = createTransportFetch({
    origin,
    transport: input.transport,
    ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
  });
  const api = createClient<paths>({ baseUrl: origin.isOk ? origin.value : REFUSED_BASE_URL, fetch });
  return createGatewayResources(api, origin);
}
