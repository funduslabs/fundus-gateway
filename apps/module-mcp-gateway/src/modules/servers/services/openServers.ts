import type { FakeGateway } from "../../../../test/fixtures/interfaces/FakeGateway.ts";
import { fakeGateway } from "../../../../test/fixtures/services/fakeGateway.ts";
import { openConsole } from "../../../services/openConsole.tsx";
import { managingApprover } from "../constants/managingApprover.ts";

/**
 * Opens the console with a fake gateway, as a person with `granted`.
 * @param path The path below `/mcp-gateway`.
 * @param granted The person's permissions; by default a platform team member who may also approve.
 * @param gateway The fake gateway that answers the requests.
 * @returns The fake gateway, the test platform, the query client and the router.
 */
export async function openServers(
  path: string,
  granted: readonly string[] = managingApprover,
  gateway: FakeGateway = fakeGateway(),
) {
  return { gateway, ...(await openConsole(path, { permissions: [...granted], fetch: gateway })) };
}
