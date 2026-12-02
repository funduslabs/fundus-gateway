import { z } from "zod";

/** zod twin of `Tools`: one `tools` resource object, a tool of a server as its last discovery found it. */
export const toolsSchema = z.strictObject({
  type: z.literal("tools"),
  id: z.string(),
  attributes: z.strictObject({
    name: z.string(),
    exposedName: z.string(),
    title: z.string().nullable(),
    description: z.string().nullable(),
    inputSchema: z.record(z.string(), z.unknown()),
    outputSchema: z.record(z.string(), z.unknown()).nullable(),
    annotations: z.record(z.string(), z.unknown()).nullable(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  }),
  relationships: z.strictObject({
    server: z.strictObject({ data: z.strictObject({ type: z.literal("servers"), id: z.string() }) }),
  }),
});
