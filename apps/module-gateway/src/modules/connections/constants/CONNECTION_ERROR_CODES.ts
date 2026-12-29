/**
 * The codes the gateway returns to the page with when a connection did not
 * complete. Only these are reported: anybody can write another word into the
 * address of the page.
 */
export const CONNECTION_ERROR_CODES: ReadonlySet<string> = new Set([
  "connections_unavailable",
  "oauth_callback_invalid",
  "oauth_client_invalid",
  "oauth_discovery_failed",
  "oauth_grant_invalid",
  "oauth_state_invalid",
  "oauth_target_rejected",
  "oauth_target_timeout",
  "oauth_target_unavailable",
  "oauth_target_unsupported",
]);
