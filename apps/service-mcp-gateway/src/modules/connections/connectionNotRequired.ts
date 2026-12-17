import type { RequestError } from "@fundusstack/server";

/** `409` `connection_not_required`: the server reaches its target system without a person's connection. */
export function connectionNotRequired(mode: string): RequestError {
  return {
    code: "connection_not_required",
    detail: `A server with the credential mode ${mode} needs no personal connection; only oauth_per_person does.`,
  };
}
