import type { ITelemetry } from "@fundusstack/server-sdk/http";

/** A histogram of the service's meter, as `createHistogram` makes it. */
export type IHistogram = ReturnType<ITelemetry["meter"]["createHistogram"]>;
