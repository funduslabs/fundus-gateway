import { fakeGateway } from "../../../../test/fixtures/services/fakeGateway.ts";
import { openConsole } from "../../../services/openConsole.tsx";
import { securityLead } from "../constants/securityLead.ts";

/**
 * Opens the console in a test with a fake gateway, as a person with `granted`.
 * @param path The path below `/mcp-gateway`.
 * @param granted The permissions of the person; a security lead's by default.
 * @param gateway The fake gateway that answers the requests.
 * @returns The fake gateway, the test platform, the query client and the router.
 */
export async function openAccess(
  path: string,
  granted: readonly string[] = securityLead,
  gateway = fakeGateway(),
) {
  return { gateway, ...(await openConsole(path, { permissions: [...granted], fetch: gateway })) };
}
