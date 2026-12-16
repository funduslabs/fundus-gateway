import type { serverDetailTabs } from "../constants/serverDetailTabs.ts";

/** One of the gateway's own tabs of a server. */
export type ServerTab = (typeof serverDetailTabs)[number];
