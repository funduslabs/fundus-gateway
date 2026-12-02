import { z } from "zod";
import { granteeSchema } from "./granteeSchema.ts";

/**
 * zod twin of `RecommendedPermissionApplicationsDocument`: the request body
 * of `applyRecommendedPermissions`, the recommendations the administrator
 * accepts, each with the users and teams chosen for it.
 */
export const recommendedPermissionApplicationsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("recommended-permission-applications"),
    attributes: z.strictObject({
      grants: z
        .array(
          z.strictObject({
            recommendation: z.string().min(1).max(64),
            grantees: z.array(granteeSchema).min(1).max(50),
          }),
        )
        .min(1)
        .max(50)
        .refine(
          (grants) => new Set(grants.map((grant) => grant.recommendation)).size === grants.length,
          "Each recommendation at most once.",
        ),
    }),
  }),
});
