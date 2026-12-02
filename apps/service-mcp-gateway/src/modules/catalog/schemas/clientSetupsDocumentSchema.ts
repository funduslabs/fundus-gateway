import { z } from "zod";
import { clientSetupsSchema } from "./clientSetupsSchema.ts";

/** zod twin of `ClientSetupsDocument`: the client setup of one virtual server. */
export const clientSetupsDocumentSchema = z.strictObject({ data: clientSetupsSchema });
