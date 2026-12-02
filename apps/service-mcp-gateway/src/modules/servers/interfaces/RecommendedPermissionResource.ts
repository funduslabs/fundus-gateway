import type { z } from "zod";
import type { recommendedPermissionsSchema } from "../schemas/recommendedPermissionsSchema.ts";

/** A `recommended-permissions` resource object. */
export type RecommendedPermissionResource = z.infer<typeof recommendedPermissionsSchema>;
