import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import { isKeyOf } from "./isKeyOf.ts";

/** Texts of `pages.killSwitches.stop`. */
const STOP = "pages.killSwitches.stop";

/** The message of each refusal code, in `pages.killSwitches.stop`. */
const CODE_KEYS = {
  kill_switch_exists: "errorExists",
  subject_not_found: "errorSubject",
  gateway_not_provisioned: "errorNoGateway",
  relationships_not_applied: "errorNotApplied",
} as const;

/**
 * The message of a refused trigger, naming the next step.
 * @param error The error of the trigger.
 * @returns The key of the message.
 */
export function triggerRefusalKeyOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  const code = refusal?.code;
  if (isKeyOf(CODE_KEYS, code)) return `${STOP}.${CODE_KEYS[code]}`;
  if (refusal?.status === 404) return `${STOP}.errorForbidden`;
  return `${STOP}.errorUnknown`;
}
