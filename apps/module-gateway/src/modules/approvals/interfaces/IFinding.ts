import type { IApproval } from "@fundusstack/gateway-sdk";

/** A suspicious passage of a tool definition, as the gateway found it. */
export type IFinding = Extract<NonNullable<IApproval["findings"]>[number], { passage: string }>;
