import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `kill_switch_released`: the kill switch is released already; trigger a new one to stop its target again.
 *
 * @returns The error.
 */
export function killSwitchReleased(): IRequestError {
  return {
    code: "kill_switch_released",
    detail: "This kill switch is released already; trigger a new one to stop its target again.",
  };
}
