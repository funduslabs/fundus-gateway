import { createApiCallRecorder } from "@funduslabs/testing";
import { coverageDirectory } from "../support/coverageDirectory.ts";

/** Records a call for the coverage gate; the gateway's own recorder. */
const recordCall = createApiCallRecorder({ coverageDirectory });

/**
 * Records one response of a scenario for the API coverage gate and returns
 * the operation of the service's `/_openapi.json` it belongs to, if any.
 * The document is the one `startEnvironment` saved from the running service.
 * The proxy forwards `/v1/…` without `/api/mcp-gateway`, which the gateway
 * gives back before routing, so such a path is recorded with the prefix.
 */
export const recordApiCall: typeof recordCall = (call) =>
  recordCall({ ...call, path: call.path.startsWith("/v1/") ? `/api/mcp-gateway${call.path}` : call.path });
