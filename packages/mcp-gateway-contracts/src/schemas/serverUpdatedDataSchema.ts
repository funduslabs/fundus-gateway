import { z } from "zod";
import { changedFieldsSchema } from "./changedFieldsSchema.ts";
import { changeSchemaOf } from "./changeSchemaOf.ts";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** The limits whose change is made visible. */
const LIMITS = ["callTimeoutMs", "responseSizeBytes", "argumentValidation"] as const;

/**
 * A changed server: the names of its changed attributes, and the old and
 * new values of the settings whose change is made visible
 * (call timeout, response size limit, argument validation).
 */
export const serverUpdatedDataSchema: z.ZodObject<
  {
    serverId: z.ZodUUID;
    changedFields: z.ZodArray<z.ZodString>;
    limits: z.ZodOptional<
      z.ZodObject<
        {
          callTimeoutMs: z.ZodOptional<z.ZodObject<{ from: z.ZodInt; to: z.ZodInt }, z.core.$strict>>;
          responseSizeBytes: z.ZodOptional<z.ZodObject<{ from: z.ZodInt; to: z.ZodInt }, z.core.$strict>>;
          argumentValidation: z.ZodOptional<
            z.ZodObject<{ from: z.ZodBoolean; to: z.ZodBoolean }, z.core.$strict>
          >;
        },
        z.core.$strict
      >
    >;
  },
  z.core.$strict
> = z
  .strictObject({
    serverId: resourceIdSchema(),
    changedFields: changedFieldsSchema,
    limits: z
      .strictObject({
        callTimeoutMs: changeSchemaOf(z.int().positive()).optional(),
        responseSizeBytes: changeSchemaOf(z.int().positive()).optional(),
        argumentValidation: changeSchemaOf(z.boolean()).optional(),
      })
      .optional(),
  })
  .superRefine((data, context) => {
    for (const limit of LIMITS) {
      if (data.changedFields.includes(limit) !== (data.limits?.[limit] !== undefined)) {
        context.addIssue({
          code: "custom",
          path: ["limits", limit],
          message: "is required exactly when the limit is a changed field.",
        });
      }
    }
  });
