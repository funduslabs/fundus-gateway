import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { fakeResource } from "./fakeResource.ts";

/**
 * The resource object of a re-identification: its cited records are a relationship.
 * @param request The re-identification.
 * @returns The resource object.
 */
export function fakeReidentificationResource({ auditRecordIds, ...request }: IReidentification): unknown {
  return {
    ...(fakeResource("reidentifications", request) as object),
    relationships: { auditRecords: { data: auditRecordIds.map((id) => ({ type: "audit-records", id })) } },
  };
}
