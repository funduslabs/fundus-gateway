import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import { isKeyOf } from "../../../services/isKeyOf.ts";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/** The message of each refusal code, in `pages.servers.credentials`. */
const CODE_KEYS = {
  permission_missing: "errorNotUsable",
  credential_unavailable: "errorUnavailable",
  credential_rejected: "errorRejected",
  upstream_unauthorized: "errorRejected",
  discovery_failed: "errorDiscoveryFailed",
  credentials_not_configurable: "errorNotConfigurable",
  feature_off_in_demo: "errorOffInDemo",
  demo_mode_unknown: "errorDemoModeUnknown",
} as const;

/**
 * The message of a refused change of a server's credentials, naming the next step.
 * @param error The error of the change.
 * @returns The key of the message.
 */
export function credentialsRefusalKeyOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${CREDENTIALS}.errorUnknown`;
  // The code as the gateway sent it: `IApiError.code` holds registry codes only.
  const code = refusal.errors[0]?.code ?? refusal.code;
  if (isKeyOf(CODE_KEYS, code)) return `${CREDENTIALS}.${CODE_KEYS[code]}`;
  if (refusal.status === 412) return `${CREDENTIALS}.errorChanged`;
  if (refusal.status === 400) return `${CREDENTIALS}.errorInvalid`;
  return `${CREDENTIALS}.errorUnknown`;
}
