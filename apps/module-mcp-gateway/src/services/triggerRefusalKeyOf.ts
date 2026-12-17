import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/**
 * The message of a refused trigger, naming the next step.
 * @param error The error of the trigger.
 * @returns The key of the message.
 */
export function triggerRefusalKeyOf(error: unknown): string {
  if (apiErrorOf(error)?.code === "kill_switch_exists") return `${STOP}.errorExists`;
  if (apiErrorOf(error)?.code === "subject_not_found") return `${STOP}.errorSubject`;
  if (apiErrorOf(error)?.code === "gateway_not_provisioned") return `${STOP}.errorNoGateway`;
  if (apiErrorOf(error)?.code === "relationships_not_applied") return `${STOP}.errorNotApplied`;
  if (apiErrorOf(error)?.status === 404) return `${STOP}.errorForbidden`;
  return `${STOP}.errorUnknown`;
}
