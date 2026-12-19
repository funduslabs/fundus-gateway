import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import { fakeResource } from "./fakeResource.ts";

/**
 * The resource object of an approval: its subject is a relationship.
 * @param approval The approval.
 * @returns The resource object.
 */
export function fakeApprovalResource({ subject, ...approval }: IApproval): unknown {
  return {
    ...(fakeResource("approvals", approval) as object),
    relationships: { subject: { data: subject } },
  };
}
