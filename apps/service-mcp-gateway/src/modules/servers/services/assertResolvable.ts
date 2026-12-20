import { err, type IResult, ok } from "@fundusstack/core";
import { type IRequestError } from "@fundusstack/server";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { secretProviderMissing } from "../errors/secretProviderMissing.ts";

/**
 * Checks that the gateway has a secret provider to resolve references with, `422`
 * `secret_provider_missing` otherwise.
 *
 * @param context - The request, with the gateway's configuration.
 * @returns Nothing when a secret provider is configured, else `secret_provider_missing`.
 */
export function assertResolvable(context: Pick<IRequestContext, "config">): IResult<void, IRequestError> {
  if (context.config.secretProvider === undefined) {
    return err(
      secretProviderMissing(
        "The gateway has no secret provider, so it accepts no secret reference; store the secret in the gateway instead.",
      ),
    );
  }
  return ok(undefined);
}
