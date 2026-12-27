import { z } from "zod";

/** zod twin of `WouldBeDenials`: the would-be denials of one tool or one server. */
export const wouldBeDenialsSchema = z.strictObject({
  type: z.literal("would-be-denials"),
  id: z.string(),
  attributes: z.strictObject({
    calls: z.int().nonnegative(),
    people: z.int().nonnegative(),
    toolName: z.string().nullable(),
    firstCalledAt: z.iso.datetime({ offset: true }),
    lastCalledAt: z.iso.datetime({ offset: true }),
  }),
  relationships: z.strictObject({
    server: z.strictObject({ data: z.strictObject({ type: z.literal("servers"), id: z.string() }) }),
    tool: z.strictObject({
      data: z.strictObject({ type: z.literal("tools"), id: z.string() }).nullable(),
    }),
  }),
});
