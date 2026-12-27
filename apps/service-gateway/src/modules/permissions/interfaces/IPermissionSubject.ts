import type { z } from "zod";
import type { permissionSubjectSchema } from "../schemas/permissionSubjectSchema.ts";

/** Who receives a grant, as the `permissions` resource shows it. */
export type IPermissionSubject = z.infer<typeof permissionSubjectSchema>;
