import type { z } from "zod";
import type { definitionFindingSchema } from "../schemas/definitionFindingSchema.ts";

/** A suspicious passage of a tool definition, as an approval request stores and shows it. */
export type IDefinitionFinding = z.infer<typeof definitionFindingSchema>;
