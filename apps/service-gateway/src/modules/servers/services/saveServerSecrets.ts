import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { secretBindingRefused } from "../errors/secretBindingRefused.ts";
import type { ISaveServerSecretsArgs } from "../interfaces/ISaveServerSecretsArgs.ts";
import { secretObjectOf } from "./secretObjectOf.ts";
import { settleServerSecrets } from "./settleServerSecrets.ts";

/**
 * Saves a server's credential configuration together with the bindings of
 * its secret at the platform: the secret is bound to the server for the
 * caller, who needs the right `use` on it, before anything is resolved or
 * written, and a binding the saved server no longer needs is ended
 * afterwards. When the save fails, the new binding is ended again. A
 * binding that could not be ended stays until the next sweep
 * (`startSecretBindingSweeper`).
 *
 * @param context - The request, with the caller the secret is bound for.
 * @param input - The server, the secret it will reference and how it is saved.
 * @returns What was saved, or why the secret was not bound or the server not saved.
 */
export async function saveServerSecrets<TValue>(
  context: IRequestContext,
  input: ISaveServerSecretsArgs<TValue>,
): Promise<IResult<TValue, IRequestError>> {
  const { current, reference, save } = input;
  if (reference === null) {
    const saved = await save();
    if (saved.isOk) await settleServerSecrets(context, current);
    return saved;
  }
  const saved = await context.secretBinder.save({
    ...secretObjectOf(context, current.id),
    references: [reference],
    user: context.callerCredentials.transportOf(context.caller),
    save: async () => {
      const own = await save();
      // Told apart from the binder's own errors.
      return own.isOk ? own : err({ ownError: own.error });
    },
  });
  if (!saved.isOk) {
    return err(
      "ownError" in saved.error ? saved.error.ownError : secretBindingRefused(saved.error, input.pointer),
    );
  }
  const { value, settled } = saved.value;
  if (!settled.isOk) {
    context.logger.warn("secret bindings not settled", {
      serverId: current.id,
      reason: settled.error.code,
    });
  }
  return ok(value);
}
