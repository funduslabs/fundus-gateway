import type { z } from "zod";
import type { serverOwnerSchema } from "../schemas/serverOwnerSchema.ts";

/** The user or team of the platform responsible for a server. */
export type ServerOwner = z.infer<typeof serverOwnerSchema>;
