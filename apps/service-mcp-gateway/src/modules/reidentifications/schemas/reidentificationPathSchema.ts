import { z } from "zod";
import { reidentificationIdSchema } from "./reidentificationIdSchema.ts";

/** Path parameters of the operations on one re-identification; a malformed id is a `404`. */
export const reidentificationPathSchema = z.object({ id: reidentificationIdSchema });
