import { FundusError } from "@fundusstack/core";

/** `409` `connection_not_required`: the server reaches its target system without a person's connection. */
export function connectionNotRequired(mode: string): FundusError {
  return new FundusError(
    "connection_not_required",
    `A server with the credential mode ${mode} needs no personal connection; only oauth_per_person does.`,
    { status: 409 },
  );
}
