import type { z } from "zod";
import type { templateSchema } from "../schemas/templateSchema.ts";

/** A validated catalog template (ADR 0010 §2). */
export type Template = z.output<typeof templateSchema>;
