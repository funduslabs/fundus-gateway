import type { IApiError } from "@fundusstack/platform-sdk";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { credentialUnavailable } from "../../../errors/credentialUnavailable.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * Why the platform did not bind a secret to a server, pointing at the field
 * that names it: `403` `permission_missing` when the caller may see the
 * secret but not use it, `422` `credential_unavailable` when it does not
 * exist or the caller may not see it, which look the same. Any other
 * failure keeps the platform's code.
 *
 * @param error - The platform's answer.
 * @param pointer - The JSON pointer to the reference in the request.
 * @returns The request error; it never repeats the reference.
 */
export function secretBindingRefused(error: IApiError, pointer: string): IRequestError {
  const source = { pointer };
  if (error.code === "permission_missing") {
    return { code: "permission_missing", detail: "The right to use this secret is missing.", source };
  }
  if (error.code === "validation_failed" || error.code === "invalid_secret_reference") {
    return { ...credentialUnavailable("secret_not_found"), source };
  }
  return requestErrorOfStack(error);
}
