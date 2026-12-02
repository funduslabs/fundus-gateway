import type { z } from "zod";
import type { callersAttributesSchema } from "../schemas/callersAttributesSchema.ts";

/** A `callers` resource object: the caller of a request as the gateway sees it. */
export interface CallerResource {
  /** Always `callers`. */
  readonly type: "callers";
  /** The principal's id (`usr_…`, `sac_…`). */
  readonly id: string;
  /** Tenant, principal type and acting client. */
  readonly attributes: z.infer<typeof callersAttributesSchema>;
}
