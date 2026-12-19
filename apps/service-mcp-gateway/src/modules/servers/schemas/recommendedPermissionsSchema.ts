import { z } from "zod";
import { recommendationAudiences } from "../../templates/constants/recommendationAudiences.ts";

/** zod twin of `RecommendedPermissions`: a recommendation of the server's template, resolved against its tools. */
export const recommendedPermissionsSchema = z.strictObject({
  type: z.literal("recommended-permissions"),
  id: z.string(),
  attributes: z.strictObject({
    recommendation: z.string(),
    templateId: z.string(),
    templateVersion: z.int().positive(),
    audience: z.enum(recommendationAudiences),
    description: z.strictObject({ en: z.string(), de: z.string() }),
    tools: z.array(z.strictObject({ id: z.string(), name: z.string(), exposedName: z.string() })),
    missingTools: z.array(z.string()),
  }),
});
