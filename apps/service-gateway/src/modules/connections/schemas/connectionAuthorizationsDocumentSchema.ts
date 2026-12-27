import { z } from "zod";
import { connectionAuthorizationsSchema } from "./connectionAuthorizationsSchema.ts";

/** zod twin of `ConnectionAuthorizationsDocument`: a started authorization. */
export const connectionAuthorizationsDocumentSchema = z.strictObject({
  data: connectionAuthorizationsSchema,
});
