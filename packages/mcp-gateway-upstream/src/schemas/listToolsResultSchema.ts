import { z } from "zod";
import { upstreamToolSchema } from "./upstreamToolSchema.ts";

/** One page of a `tools/list` result. */
export const listToolsResultSchema = z.looseObject({
  tools: z.array(upstreamToolSchema),
  nextCursor: z.string().min(1).optional(),
});
