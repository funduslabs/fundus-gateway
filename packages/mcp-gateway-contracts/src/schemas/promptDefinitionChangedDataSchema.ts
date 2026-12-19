import { z } from "zod";
import { HASH_RULE } from "../constants/HASH_RULE.ts";
import { hashMatchesChange } from "../services/hashMatchesChange.ts";
import { definitionHashSchema } from "./definitionHashSchema.ts";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** What happened to the pinned definition of a prompt; a removed one has no hash. */
export const promptDefinitionChangedDataSchema: z.ZodObject<
  {
    serverId: z.ZodUUID;
    promptId: z.ZodUUID;
    change: z.ZodEnum<{ added: "added"; changed: "changed"; removed: "removed" }>;
    definitionHash: z.ZodOptional<z.ZodString>;
  },
  z.core.$strict
> = z
  .strictObject({
    serverId: resourceIdSchema(),
    promptId: resourceIdSchema(),
    change: z.enum(["added", "changed", "removed"]),
    definitionHash: definitionHashSchema.optional(),
  })
  .refine(hashMatchesChange, HASH_RULE);
