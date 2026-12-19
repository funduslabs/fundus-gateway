import type { z } from "zod";
import type { permissionsSchema } from "../schemas/permissionsSchema.ts";

/** A `permissions` resource object. */
export type IPermissionResource = z.infer<typeof permissionsSchema>;
