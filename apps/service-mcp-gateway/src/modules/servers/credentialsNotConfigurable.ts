import { FundusError } from "@funduslabs/core";

/**
 * `409` `credentials_not_configurable`: the server's credential mode has
 * nothing of this kind to configure: no secret reference for `none` and
 * `oauth_per_person`, no OAuth configuration but for `oauth_per_person`
 * (ADR 0019 §2, ADR 0025 §1).
 */
export function credentialsNotConfigurable(mode: string, what: "reference" | "oauth"): FundusError {
  return new FundusError(
    "credentials_not_configurable",
    what === "reference"
      ? `A server with the credential mode ${mode} has no secret reference to configure.`
      : `A server with the credential mode ${mode} has no OAuth configuration; only oauth_per_person has.`,
    { status: 409 },
  );
}
