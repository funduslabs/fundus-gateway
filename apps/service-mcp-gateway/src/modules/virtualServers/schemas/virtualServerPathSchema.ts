import { z } from "zod";
import { virtualServerIdSchema } from "../../../schemas/virtualServerIdSchema.ts";

/** Path parameters of the operations on one virtual server (`/v1/virtual-servers/{id}`); a malformed id is a `404`. */
export const virtualServerPathSchema = z.object({ id: virtualServerIdSchema });
