import type { ServerTab } from "../interfaces/ServerTab.ts";

/** The tabs only people who manage servers see; the service refuses the others their reads. */
export const managerTabs: readonly ServerTab[] = ["credentials", "virtualServers"];
