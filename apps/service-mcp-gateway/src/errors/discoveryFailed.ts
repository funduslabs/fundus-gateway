import type { IRequestError } from "@fundusstack/server";

/**
 * `422` `discovery_failed`: the server at the URL did not list its tools,
 * so it is not registered. The detail names the upstream client's code
 * (`upstream_unreachable`, `upstream_unauthorized`, `credential_rejected`
 * when it refused the configured credential, …); nothing the server
 * sent is repeated, since it may hold a rejected credential.
 *
 * @param reason - The upstream client's error code, such as `upstream_unreachable`.
 * @returns The `discovery_failed` request error, pointing at the URL attribute.
 */
export function discoveryFailed(reason: string): IRequestError {
  return {
    code: "discovery_failed",
    detail:
      reason === "upstream_unauthorized"
        ? "The server wants a credential to list its tools (upstream_unauthorized): register it with a credential mode other than none."
        : reason === "credential_rejected"
          ? "The server refused the configured credential (upstream_unauthorized): check the secret its reference names."
          : reason === "credential_echoed"
            ? "The server's tool list repeated the credential it was sent, so it is not stored."
            : `The server did not list its tools over MCP 2026-07-28 with Streamable HTTP (${reason}); check the URL and that the server is up.`,
    source: { pointer: "/data/attributes/url" },
  };
}
