import { z } from "zod";
import { permissionIdSchema } from "./permissionIdSchema.ts";

/** Path parameters of the operations on one grant (`/v1/permissions/{id}`); a malformed id is a `404`. */
export const permissionPathSchema = z.object({ id: permissionIdSchema });
