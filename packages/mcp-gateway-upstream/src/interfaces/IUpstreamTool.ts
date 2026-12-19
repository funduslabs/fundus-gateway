import type { z } from "zod";
import type { upstreamToolSchema } from "../schemas/upstreamToolSchema.ts";

/** A tool definition as the upstream server lists it, every field kept (for the pinned hash). */
export type IUpstreamTool = z.infer<typeof upstreamToolSchema>;
