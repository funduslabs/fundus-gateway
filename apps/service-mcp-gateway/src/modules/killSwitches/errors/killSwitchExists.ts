import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `kill_switch_exists`: the target is stopped already, or its release is not confirmed yet.
 *
 * @returns The error, with a detail that asks to release the existing kill switch first.
 */
export function killSwitchExists(): IRequestError {
  return {
    code: "kill_switch_exists",
    detail: "A kill switch stops this target already; release it before triggering another.",
  };
}
