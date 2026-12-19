import { z } from "zod";
import { virtualServersSchema } from "./virtualServersSchema.ts";

/** zod twin of `VirtualServersDocument`: one virtual server. */
export const virtualServersDocumentSchema = z.strictObject({ data: virtualServersSchema });
