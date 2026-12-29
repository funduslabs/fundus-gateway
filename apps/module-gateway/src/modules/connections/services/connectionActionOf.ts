import type { IUsageAction } from "@fundusstack/module-sdk";
import { CONNECT_FLOW } from "../../../constants/CONNECT_FLOW.ts";
import { CONNECTION_ERROR_CODES } from "../constants/CONNECTION_ERROR_CODES.ts";
import type { IConnectionOutcome } from "../interfaces/IConnectionOutcome.ts";

/**
 * The end of the connect flow after the target system sent the browser back:
 * a person who declined there cancelled it. The flow began on a page that is
 * gone, so its duration is not known and reported as 0.
 * @param outcome What the query of the page says.
 * @returns The action to report; `undefined` when the page was opened for something else.
 */
export function connectionActionOf({
  isConnected,
  error,
}: IConnectionOutcome): IUsageAction<typeof CONNECT_FLOW> | undefined {
  if (isConnected) return { name: "flow_succeeded", flow: CONNECT_FLOW, durationMs: 0 };
  if (error === undefined) return undefined;
  if (error === "oauth_authorization_denied")
    return { name: "flow_cancelled", flow: CONNECT_FLOW, durationMs: 0 };
  return {
    name: "flow_failed",
    flow: CONNECT_FLOW,
    error: CONNECTION_ERROR_CODES.has(error) ? { code: error } : {},
  };
}
