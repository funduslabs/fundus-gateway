import type { z } from "zod";
import type { toolsSchema } from "../schemas/toolsSchema.ts";

/** A `tools` resource object. */
export type IToolResource = z.infer<typeof toolsSchema>;
