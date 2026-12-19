import type { z } from "zod";
import type { clientSetupsSchema } from "../schemas/clientSetupsSchema.ts";

/** A `client-setups` resource object. */
export type IClientSetupResource = z.infer<typeof clientSetupsSchema>;
