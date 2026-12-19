import { z } from "zod";
import { toolIdSchema } from "./toolIdSchema.ts";

/** Path parameters of the operations on one tool (`/v1/tools/{id}`); a malformed id is a `404`. */
export const toolPathSchema = z.object({ id: toolIdSchema });
