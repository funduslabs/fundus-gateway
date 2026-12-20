import { z } from "zod";

/** A JSON object of an answer whose members the SDK passes on unchecked, such as a tool's input schema. */
export const jsonObjectSchema: z.ZodType<Record<string, unknown>> = z.record(z.string(), z.unknown());
