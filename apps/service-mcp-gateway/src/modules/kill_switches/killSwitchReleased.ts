import { FundusError } from "@fundusstack/core";

/** `409` `kill_switch_released`: the kill switch is released already; trigger a new one to stop its target again. */
export function killSwitchReleased(): FundusError {
  return new FundusError(
    "kill_switch_released",
    "This kill switch is released already; trigger a new one to stop its target again.",
    { status: 409 },
  );
}
