import type { z } from "zod";
import type { toolsSchema } from "../schemas/toolsSchema.ts";

/** A `tools` resource object. */
export type ToolResource = z.infer<typeof toolsSchema>;
