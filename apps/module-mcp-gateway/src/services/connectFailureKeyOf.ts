import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import { isKeyOf } from "./isKeyOf.ts";

/** The text of each refusal code, the same in every section that connects an account. */
const CODE_KEYS = {
  connection_not_required: "connectNotRequired",
  connections_unavailable: "connectUnavailable",
  // The target refuses the gateway as a client: only an administrator can register one there.
  oauth_target_rejected: "connectRejected",
  oauth_target_unsupported: "connectRejected",
  oauth_client_invalid: "connectRejected",
  feature_off_in_demo: "connectOffInDemo",
  demo_mode_unknown: "connectDemoModeUnknown",
} as const;

/**
 * The text of a refused connection attempt, naming the next step.
 * @param error The error of the attempt.
 * @param texts The section of the texts, such as `pages.connections`.
 * @returns The key of the text.
 */
export function connectFailureKeyOf(error: unknown, texts: string): string {
  const refusal = apiErrorOf(error);
  const code = refusal?.code;
  if (refusal?.status === 404) return `${texts}.connectNotFound`;
  if (isKeyOf(CODE_KEYS, code)) return `${texts}.${CODE_KEYS[code]}`;
  return `${texts}.connectFailed`;
}
