import type { z } from "zod";
import type { virtualServersSchema } from "../schemas/virtualServersSchema.ts";

/** A `virtual-servers` resource object. */
export type VirtualServerResource = z.infer<typeof virtualServersSchema>;
