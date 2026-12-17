import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { secretKindMismatch } from "../secretKindMismatch.ts";

/**
 * With Vault configured, a `dynamic_secret` server's reference must name a
 * `dynamic` mount and a `secret_reference` server's must not,
 * `422` `secret_kind_mismatch` otherwise: checked when the reference is
 * configured and again whenever it is acquired, so a provider
 * configuration changed later never turns an approved dynamic secret into
 * a long-lived stored one, nor issues a lease nothing revokes.
 */
export function assertCredentialKind(
  context: Pick<ApplicationContext, "config" | "secrets">,
  mode: string,
  reference: string,
): IResult<void, RequestError> {
  if (context.config.secrets.vault === undefined) return ok(undefined);
  const dynamic = context.secrets.isDynamic(reference);
  if (mode === "dynamic_secret" && !dynamic) {
    return err(secretKindMismatch("A dynamic secret must name a dynamic mount of the gateway's Vault."));
  }
  if (mode === "secret_reference" && dynamic) {
    return err(
      secretKindMismatch(
        "A secret reference must name a stored secret, not a dynamic mount of the gateway's Vault: use the mode dynamic_secret for it.",
      ),
    );
  }
  return ok(undefined);
}
