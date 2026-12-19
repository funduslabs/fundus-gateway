import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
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
  wanted: Omit<IPermission, "id" | "status" | "createdAt">,
): IPermission | undefined {
  const exists = [...state.grants.values()].some(
    (grant) =>
      grant.subject.id === wanted.subject.id &&
      grant.serverId === wanted.serverId &&
      grant.toolId === wanted.toolId &&
      grant.access === wanted.access,
  );
  if (exists) return undefined;
  const grant: IPermission = {
    ...wanted,
    subject: {
      ...wanted.subject,
      shouldIncludeSubteams: wanted.subject.shouldIncludeSubteams ?? false,
    } as IPermission["subject"],
    id: fakeNextId(state, "pgr"),
    status: "active",
    createdAt: fakeNow(),
  };
  state.grants.set(grant.id, grant);
  return grant;
}
