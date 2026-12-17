import type { RequestError } from "@fundusstack/server";

/** `409` `kill_switch_exists`: the target is stopped already, or its release is not confirmed yet. */
export function killSwitchExists(): RequestError {
  return {
    code: "kill_switch_exists",
    detail: "A kill switch stops this target already; release it before triggering another.",
  };
}
