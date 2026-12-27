import { toErrorResponse } from "@fundusstack/platform-sdk/api";
import { err } from "@fundusstack/platform-sdk/core";
import createClient from "openapi-fetch";
import { useContext } from "react";
import { createGatewayResources } from "../services/createGatewayResources.ts";
import { gatewayError } from "../errors/gatewayError.ts";
import type { paths } from "../generated/v1.ts";
import type { IMcpGatewayClientScope } from "../interfaces/IMcpGatewayClientScope.ts";
import { mcpGatewayClientContext } from "../providers/mcpGatewayClientContext.ts";

/**
 * The client, tenant and principal of the nearest `McpGatewayClientProvider`.
 * Without one, every call of the client fails with `internal`, so a query
 * reports the missing provider instead of the hook throwing while it renders.
 *
 * @returns The client with the tenant and principal its queries are keyed by.
 */
export function useMcpGatewayClient(): IMcpGatewayClientScope {
  const scope = useContext(mcpGatewayClientContext);
  if (scope !== undefined) return scope;
  const missing = gatewayError("internal", "The gateway hooks need a McpGatewayClientProvider above them.");
  const api = createClient<paths>({
    baseUrl: "https://tenant.invalid",
    fetch: async () => toErrorResponse(missing),
  });
  return { client: createGatewayResources(api, err(missing)), tenantId: "", principalId: "" };
}
