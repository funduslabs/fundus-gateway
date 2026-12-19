import { z } from "zod";
import { serverIdSchema } from "../../servers/schemas/serverIdSchema.ts";

/** Path parameters of the callback of a server's authorizations; a malformed id is a `404`. */
export const connectionCallbackPathSchema = z.object({ serverId: serverIdSchema });
