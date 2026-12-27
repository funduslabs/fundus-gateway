import { z } from "zod";
import { countSchema } from "./countSchema.ts";
import { timeSchema } from "./timeSchema.ts";

/** An export: the time range and the number of records, without the other filters. */
export const auditRecordsExportedDataSchema: z.ZodObject<
  {
    format: z.ZodEnum<{ json: "json"; ocsf: "ocsf" }>;
    from: z.ZodISODateTime;
    to: z.ZodISODateTime;
    recordCount: z.ZodInt;
  },
  z.core.$strict
> = z
  .strictObject({
    format: z.enum(["json", "ocsf"]),
    from: timeSchema,
    to: timeSchema,
    recordCount: countSchema,
  })
  .refine((data) => Date.parse(data.from) <= Date.parse(data.to), {
    message: "must not be before from.",
    path: ["to"],
  });
