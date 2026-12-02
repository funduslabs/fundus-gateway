import { z } from "zod";

/** zod twin of `ListLinks`: the links of a page of a list. */
export const listLinksSchema = z.strictObject({
  self: z.string().optional(),
  prev: z.string().nullable().optional(),
  next: z.string().nullable().optional(),
});
