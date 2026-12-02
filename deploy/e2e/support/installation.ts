import type { Installation } from "./interfaces/Installation.ts";

/** The installation `setUpInstallation` built before the first scenario. */
let current: Installation | undefined;

export const installation = {
  set(value: Installation): void {
    current = value;
  },
  get(): Installation {
    if (current === undefined) throw new Error("The installation was not set up.");
    return current;
  },
};
