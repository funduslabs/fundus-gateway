import { collect, type ICatalogVirtualServer } from "@fundusstack/gateway-sdk";
import { gatewayQueryKey, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { CATALOG_PAGE_SIZE } from "../../../constants/CATALOG_PAGE_SIZE.ts";
import { EXAMPLE_CALL } from "../constants/EXAMPLE_CALL.ts";

/**
 * The virtual server of the tour's example call, from the catalog: what the
 * person may use themselves, nothing more.
 * @returns The query of the virtual server; `null` when it is gone or the person may not use the tool.
 */
export function useExampleTool(): UseQueryResult<ICatalogVirtualServer | null> {
  const { client, ...scope } = useGatewayClient();
  return useQuery({
    queryKey: gatewayQueryKey(scope, "catalog-virtual-servers", "example"),
    queryFn: async () => {
      const usable = valueOrThrow(
        await collect(client.catalog.list({ filter: { isUsable: "true" }, pageSize: CATALOG_PAGE_SIZE })),
      );
      const found = usable.find(
        ({ slug, tools }) =>
          slug === EXAMPLE_CALL.virtualServer &&
          tools.some(({ exposedName }) => exposedName === EXAMPLE_CALL.tool),
      );
      return found ?? null;
    },
  });
}
