import { z } from "zod";
import { toolStatuses } from "../serverConstants.ts";

const hash = z.string().regex(/^[0-9a-f]{64}$/u);

/** zod twin of `Tools`: one `tools` resource object, a tool of a server as its last
 * discovery or check found it, and where its pinned definition stands (ADR 0013). */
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
    status: z.enum(toolStatuses),
    definitionHash: hash,
    approvedDefinitionHash: hash.nullable(),
    approvedAt: z.iso.datetime({ offset: true }).nullable(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  }),
  relationships: z.strictObject({
    server: z.strictObject({ data: z.strictObject({ type: z.literal("servers"), id: z.string() }) }),
  }),
});
