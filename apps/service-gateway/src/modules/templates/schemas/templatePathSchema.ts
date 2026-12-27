import { z } from "zod";
import { templateIdSchema } from "../../../schemas/templateIdSchema.ts";

/** Path parameters of `getTemplate` (`/v1/templates/{id}`); a malformed id is a `404`. */
export const templatePathSchema = z.object({ id: templateIdSchema });
