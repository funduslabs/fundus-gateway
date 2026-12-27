import { z } from "zod";

/** `params` of `tools/call`: the exposed name, the arguments as an object, and a progress token in `_meta`. */
export const toolCallParamsSchema = z.looseObject({
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()).optional(),
  _meta: z.looseObject({ progressToken: z.union([z.string(), z.int()]).optional() }),
});
