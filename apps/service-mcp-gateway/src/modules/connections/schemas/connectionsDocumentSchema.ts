import { z } from "zod";
import { connectionsSchema } from "./connectionsSchema.ts";

/** zod twin of `ConnectionsDocument`: one of the caller's connections. */
export const connectionsDocumentSchema = z.strictObject({ data: connectionsSchema });
