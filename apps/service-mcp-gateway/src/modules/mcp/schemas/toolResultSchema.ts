import { z } from "zod";

/** A complete tool result of MCP 2026-07-28: `content` as a list of content blocks; every other member is kept. */
export const toolResultSchema = z.looseObject({
  resultType: z.literal("complete"),
  content: z.array(z.looseObject({ type: z.string() })),
  isError: z.boolean().optional(),
});
