import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** An approved server, with its approval request and whether its requester approved it. */
export const serverApprovedDataSchema: z.ZodObject<
  { serverId: z.ZodUUID; approvalId: z.ZodOptional<z.ZodUUID>; isSelfApproved: z.ZodBoolean },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  /** The approval request, absent when the registering principal approved on registration. */
  approvalId: resourceIdSchema().optional(),
  /** Requester and approver are the same principal (FUN-69). */
  isSelfApproved: z.boolean(),
});
