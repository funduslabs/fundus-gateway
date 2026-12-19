import type { z } from "zod";
import type { recommendedPermissionsSchema } from "../schemas/recommendedPermissionsSchema.ts";

/** A `recommended-permissions` resource object. */
export type IRecommendedPermissionResource = z.infer<typeof recommendedPermissionsSchema>;
