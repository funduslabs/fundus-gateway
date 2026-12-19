import type { z } from "zod";
import type { approvalActorSchema } from "../schemas/approvalActorSchema.ts";

/** A principal that asked, decided or withdrew an approval request, or the gateway itself (`system`). */
export type IApprovalActor = z.infer<typeof approvalActorSchema>;
