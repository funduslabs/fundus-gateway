import { testPrincipalId } from "./testPrincipalId.ts";

/** The test platform's user, as the fake gateway names the requester or approver it is. */
export const testPrincipal = { type: "user" as const, id: testPrincipalId };
