import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `discovery_failed`: the server at the URL did not list its tools,
 * so it is not registered. The detail names the upstream client's code
 * (`upstream_unreachable`, `upstream_unauthorized`, `credential_rejected`
 * when it refused the configured credential, …); nothing the server
 * sent is repeated, since it may hold a rejected credential. Its log
 * fields name the reason and the upstream facts (`rpcErrorCode`,
 * `httpStatus`) for the function that drops the error.
 *
 * @param reason - The upstream client's error code, such as `upstream_unreachable`.
 * @param facts - The JSON-RPC error code or HTTP status the upstream server answered with, if any.
 * @returns The `discovery_failed` request error, pointing at the URL attribute.
 */
export function discoveryFailed(reason: string, facts: Readonly<Record<string, number>> = {}): IRequestError {
  return {
    code: "discovery_failed",
    detail:
      reason === "upstream_unauthorized"
        ? "The server wants a credential to list its tools (upstream_unauthorized): register it with a credential mode other than none."
        : reason === "credential_rejected"
          ? "The server refused the configured credential (upstream_unauthorized): check the secret its reference names."
          : reason === "credential_echoed"
            ? "The server's tool list repeated the credential it was sent, so it is not stored."
            : `The server did not list its tools over Streamable HTTP, neither as MCP 2026-07-28 nor after an initialize with 2025-03-26 to 2025-11-25 (${reason}); check the URL and that the server is up.`,
    source: { pointer: "/data/attributes/url" },
    log: { reason, ...facts },
  };
}
