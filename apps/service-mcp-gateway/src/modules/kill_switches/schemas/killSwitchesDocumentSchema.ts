import { z } from "zod";
import { killSwitchesSchema } from "./killSwitchesSchema.ts";

/** zod twin of `KillSwitchesDocument`: one kill switch. */
export const killSwitchesDocumentSchema = z.strictObject({ data: killSwitchesSchema });
