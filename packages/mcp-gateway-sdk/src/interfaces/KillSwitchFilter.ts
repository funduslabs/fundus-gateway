import type { KillSwitch } from "./KillSwitch.ts";

/** The `filter[…]` of `killSwitches.list`; list values match any of them. */
export interface KillSwitchFilter {
  /** Statuses; `["active", "releasing"]` lists what stops something now. */
  readonly status?: readonly KillSwitch["status"][];
  /** Scopes. */
  readonly scope?: readonly KillSwitch["scope"][];
  /** Server ids: kill switches of the server and of its tools. */
  readonly server?: readonly string[];
  /** Tool ids. */
  readonly tool?: readonly string[];
  /** User or service account ids of stopped persons. */
  readonly person?: readonly string[];
}
