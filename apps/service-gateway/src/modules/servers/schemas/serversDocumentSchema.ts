import { z } from "zod";
import { serversSchema } from "./serversSchema.ts";

/** zod twin of `ServersDocument`: one server. */
export const serversDocumentSchema = z.strictObject({ data: serversSchema });
