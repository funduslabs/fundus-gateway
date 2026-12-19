import type { components } from "../generated/v1.ts";

/**
 * A re-identification (`reidentifications`): its id and attributes, flat,
 * and the audit records it cites as `auditRecordIds`. Never the identity.
 */
export type IReidentification = { readonly id: string } & Readonly<
  components["schemas"]["ReidentificationsAttributes"]
> & {
    /** The audit records the request cites, `aud_…`. */
    readonly auditRecordIds: readonly string[];
  };
