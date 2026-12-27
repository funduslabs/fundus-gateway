import { z } from "zod";
import { approvalIdSchema } from "./approvalIdSchema.ts";

/** Path parameters of the operations on one approval (`/v1/approvals/{id}`); a malformed id is a `404`. */
export const approvalPathSchema = z.object({ id: approvalIdSchema });
