import { z } from "zod";
import { reidentificationsSchema } from "./reidentificationsSchema.ts";

/** zod twin of `ReidentificationsDocument`: one re-identification. */
export const reidentificationsDocumentSchema = z.strictObject({ data: reidentificationsSchema });
