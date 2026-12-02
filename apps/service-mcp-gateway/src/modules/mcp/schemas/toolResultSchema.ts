import { z } from "zod";

/** Optional members every content block may carry; any further member is kept. */
const annotated = {
  annotations: z.record(z.string(), z.unknown()).optional(),
  _meta: z.record(z.string(), z.unknown()).optional(),
};

/** The content blocks of MCP 2026-07-28, each with the members it requires. */
const contentBlockSchema = z.discriminatedUnion("type", [
  z.looseObject({ type: z.literal("text"), text: z.string(), ...annotated }),
  z.looseObject({ type: z.literal("image"), data: z.string(), mimeType: z.string(), ...annotated }),
  z.looseObject({ type: z.literal("audio"), data: z.string(), mimeType: z.string(), ...annotated }),
  z.looseObject({ type: z.literal("resource_link"), uri: z.string(), name: z.string(), ...annotated }),
  z.looseObject({
    type: z.literal("resource"),
    resource: z.looseObject({ uri: z.string() }),
    ...annotated,
  }),
]);

/**
 * A complete tool result of MCP 2026-07-28: `content` as a list of content
 * blocks of the types the protocol defines, each with its required members;
 * `structuredContent` an object; every other member is kept.
 */
export const toolResultSchema = z.looseObject({
  resultType: z.literal("complete"),
  content: z.array(contentBlockSchema),
  structuredContent: z.record(z.string(), z.unknown()).optional(),
  isError: z.boolean().optional(),
});
