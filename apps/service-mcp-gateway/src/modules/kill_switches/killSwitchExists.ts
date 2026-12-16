import { FundusError } from "@fundusstack/core";

/** `409` `kill_switch_exists`: the target is stopped already, or its release is not confirmed yet. */
export function killSwitchExists(): FundusError {
  return new FundusError(
    "kill_switch_exists",
    "A kill switch stops this target already; release it before triggering another.",
    { status: 409 },
  );
}
