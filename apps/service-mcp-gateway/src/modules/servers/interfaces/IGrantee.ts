import type { z } from "zod";
import type { granteeSchema } from "../schemas/granteeSchema.ts";

/** A user or team of the platform a permission is granted to. */
export type IGrantee = z.output<typeof granteeSchema>;
