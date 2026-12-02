import { z } from "zod";
import { approvalsSchema } from "./approvalsSchema.ts";

/** zod twin of `ApprovalsDocument`: one approval. */
export const approvalsDocumentSchema = z.strictObject({ data: approvalsSchema });
