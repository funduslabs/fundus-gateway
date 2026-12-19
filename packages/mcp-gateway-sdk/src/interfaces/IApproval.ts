import type { components } from "../generated/v1.ts";

/**
 * An approval request (`approvals`): its id and attributes, flat, and the
 * resource it is about as `subject`.
 */
export type IApproval = { readonly id: string } & Readonly<components["schemas"]["ApprovalsAttributes"]> & {
    /** The resource the request is about, e.g. `{ type: "servers", id: "srv_…" }`. */
    readonly subject: { readonly type: IApproval["subjectType"]; readonly id: string };
  };
