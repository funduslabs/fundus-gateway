import type { IVersionedSettings } from "./IVersionedSettings.ts";

/** The settings as `settings.get` answers them, with what the settings page needs besides. */
export type IReadSettings = IVersionedSettings & {
  /**
   * How many people may approve servers: with `one`, that person's own servers wait for good while
   * `isSecondApproverRequired` is on. `unknown` when the caller may not read the platform's directory.
   */
  readonly serverApprovers: "none" | "one" | "several" | "unknown";
};
