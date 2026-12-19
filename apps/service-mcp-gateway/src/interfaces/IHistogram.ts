import type { Telemetry } from "@fundusstack/server";

/** A histogram of the service's meter, as `createHistogram` makes it. */
export type IHistogram = ReturnType<Telemetry["meter"]["createHistogram"]>;
