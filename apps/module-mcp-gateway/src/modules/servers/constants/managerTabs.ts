import type { IServerTab } from "../interfaces/IServerTab.ts";

/** The tabs only people who manage servers see; the service refuses the others their reads. */
export const managerTabs: readonly IServerTab[] = ["credentials", "virtualServers"];
