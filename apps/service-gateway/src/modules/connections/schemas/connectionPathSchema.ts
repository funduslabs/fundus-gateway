import { z } from "zod";
import { connectionIdSchema } from "./connectionIdSchema.ts";

/** Path parameters of the operations on one connection (`/v1/connections/{id}`); a malformed id is a `404`. */
export const connectionPathSchema = z.object({ id: connectionIdSchema });
