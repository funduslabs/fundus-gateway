import type { z } from "zod";
import type { approvalsSchema } from "../schemas/approvalsSchema.ts";

/** An `approvals` resource object. */
export type IApprovalResource = z.infer<typeof approvalsSchema>;
