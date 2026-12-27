import type { IApproval } from "@fundusstack/gateway-sdk";

/** The snapshot of a server's request: its URL, credential mode and tools. */
export type IServerSnapshot = Extract<IApproval["snapshot"], { url: string }>;
