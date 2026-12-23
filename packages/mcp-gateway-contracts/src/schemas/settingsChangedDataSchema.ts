import { z } from "zod";
import { changeSchemaOf } from "./changeSchemaOf.ts";

/** The changed gateway settings of the tenant, each with its old and its new value; at least one. */
export const settingsChangedDataSchema: z.ZodObject<
  {
    changes: z.ZodObject<
      {
        isSecondApproverRequired: z.ZodOptional<
          z.ZodObject<{ from: z.ZodBoolean; to: z.ZodBoolean }, z.core.$strict>
        >;
      },
      z.core.$strict
    >;
  },
  z.core.$strict
> = z.strictObject({
  changes: z
    .strictObject({ isSecondApproverRequired: changeSchemaOf(z.boolean()).optional() })
    .refine((changes) => Object.keys(changes).length > 0, "must name a changed setting."),
});
