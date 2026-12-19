import { z } from "zod";
import { serverIdSchema } from "../../../schemas/serverIdSchema.ts";

/** Path parameters of the operations on one server (`/v1/servers/{id}`); a malformed id is a `404`. */
export const serverPathSchema = z.object({ id: serverIdSchema });
