import { z } from "zod";
import { permissionsSchema } from "./permissionsSchema.ts";

/** zod twin of `PermissionsDocument`: one grant. */
export const permissionsDocumentSchema = z.strictObject({ data: permissionsSchema });
