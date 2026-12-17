import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.servers.credentials`. */
const CREDENTIALS = "pages.servers.credentials";

/**
 * The message of a refused change of a server's credentials, naming the next step.
 * @param error The error of the change.
 * @returns The key of the message.
 */
export function credentialsRefusalKeyOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${CREDENTIALS}.errorUnknown`;
  // The code as the gateway sent it: `ApiError.code` holds registry codes only.
  switch (refusal.errors[0]?.code ?? refusal.code) {
    case "secret_provider_missing":
      return `${CREDENTIALS}.errorProviderMissing`;
    case "credential_unavailable":
      return `${CREDENTIALS}.errorUnavailable`;
    case "credential_rejected":
    case "upstream_unauthorized":
      return `${CREDENTIALS}.errorRejected`;
    case "discovery_failed":
      return `${CREDENTIALS}.errorDiscoveryFailed`;
    case "credentials_not_configurable":
      return `${CREDENTIALS}.errorNotConfigurable`;
    case "secret_storage_unavailable":
      return `${CREDENTIALS}.errorStorageUnavailable`;
    default:
  }
  if (refusal.status === 412) return `${CREDENTIALS}.errorChanged`;
  if (refusal.status === 400) return `${CREDENTIALS}.errorInvalid`;
  return `${CREDENTIALS}.errorUnknown`;
}
