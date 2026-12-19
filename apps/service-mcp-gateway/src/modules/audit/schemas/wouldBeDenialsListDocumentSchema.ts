import { z } from "zod";
import { listLinksSchema } from "../../../schemas/listLinksSchema.ts";
import { wouldBeDenialGroupings } from "../constants/wouldBeDenialGroupings.ts";
import { wouldBeDenialsSchema } from "./wouldBeDenialsSchema.ts";

/** zod twin of `WouldBeDenialsListDocument`: a page of the would-be denials of a time range, by tool or server. */
export const wouldBeDenialsListDocumentSchema = z.strictObject({
  data: z.array(wouldBeDenialsSchema),
  links: listLinksSchema,
  meta: z.strictObject({
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }),
    groupBy: z.enum(wouldBeDenialGroupings),
    calls: z.int().nonnegative(),
    people: z.int().nonnegative(),
    tools: z.int().nonnegative(),
    servers: z.int().nonnegative(),
    truncated: z.boolean(),
  }),
});
