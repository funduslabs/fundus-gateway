import { createApiCallRecorder } from "@fundusstack/testing-sdk/coverage";
import { coverageDirectory } from "../coverageDirectory.ts";

/** The recorder of `@fundusstack/testing-sdk`, which finds the operation of a call. */
const recordCall = createApiCallRecorder({ coverageDirectory });

/**
 * Records one response of a scenario in the run's folder and returns the
 * operation of the service's `/_openapi.json` it belongs to, if any, whose
 * documented schema the response steps check. Which scenario covers which
 * operation and status is stated by its `@operation:` tag and checked by
 * `pnpm tests:missing`, not counted at run time.
 * The document is the one `startEnvironment` saved from the running service.
 * The proxy forwards `/v1/…` without `/api/mcp-gateway`, which the gateway
 * gives back before routing, so such a path is recorded with the prefix.
 */
export const recordApiCall: typeof recordCall = (call) =>
  recordCall({ ...call, path: call.path.startsWith("/v1/") ? `/api/mcp-gateway${call.path}` : call.path });
