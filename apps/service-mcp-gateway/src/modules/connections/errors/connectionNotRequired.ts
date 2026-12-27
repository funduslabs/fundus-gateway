import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `connection_not_required`: the server reaches its target system without a person's connection.
 *
 * @param mode - The server's credential mode, named in the detail.
 * @returns The error, with a detail that only `oauth_per_person` needs a personal connection.
 */
export function connectionNotRequired(mode: string): IRequestError {
  return {
    code: "connection_not_required",
    detail: `A server with the credential mode ${mode} needs no personal connection; only oauth_per_person does.`,
  };
}
