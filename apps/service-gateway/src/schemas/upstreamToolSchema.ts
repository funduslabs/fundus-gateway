import { z } from "zod";

/** A tool of a `tools/list` result: a name and an object input schema; every other field is kept as sent. */
export const upstreamToolSchema = z.looseObject({
  name: z.string().min(1),
  inputSchema: z.looseObject({}),
});
