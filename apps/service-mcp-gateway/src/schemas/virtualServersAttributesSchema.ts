import { z } from "zod";

/** zod twin of `VirtualServersAttributes`: a virtual server as the gateway answers it. */
export const virtualServersAttributesSchema = z.strictObject({
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  tools: z.array(
    z.strictObject({
      toolId: z.string(),
      serverId: z.string(),
      name: z.string(),
      exposedName: z.string(),
      available: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
    }),
  ),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});
