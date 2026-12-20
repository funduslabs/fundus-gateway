import { z } from "zod";

/** The result of a legacy `initialize`: the version the server chose; everything else is not used. */
export const initializeResultSchema = z.looseObject({
  protocolVersion: z.string(),
});
