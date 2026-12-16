import type { Permission } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow } from "./fakeNow.ts";

/**
 * Stores a grant unless the subject holds it already.
 * @param state The fake gateway's state.
 * @param wanted The grant without its id, status and time.
 * @returns The new grant, or `undefined`.
 */
export function fakeAddGrant(
  state: IFakeGatewayState,
  wanted: Omit<Permission, "id" | "status" | "createdAt">,
): Permission | undefined {
  const exists = [...state.grants.values()].some(
    (grant) =>
      grant.subject.id === wanted.subject.id &&
      grant.serverId === wanted.serverId &&
      grant.toolId === wanted.toolId &&
      grant.access === wanted.access,
  );
  if (exists) return undefined;
  const grant: Permission = {
    ...wanted,
    subject: {
      ...wanted.subject,
      includeSubteams: wanted.subject.includeSubteams ?? false,
    } as Permission["subject"],
    id: fakeNextId(state, "pgr"),
    status: "active",
    createdAt: fakeNow(),
  };
  state.grants.set(grant.id, grant);
  return grant;
}
