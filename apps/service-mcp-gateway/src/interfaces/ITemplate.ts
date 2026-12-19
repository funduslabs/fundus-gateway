import type { z } from "zod";
import type { templateSchema } from "../schemas/templateSchema.ts";

/** A validated catalog template. */
export type ITemplate = z.output<typeof templateSchema>;
