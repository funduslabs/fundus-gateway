import { z } from "zod";

/**
 * The schema of an attribute the SDK passes on as the gateway sent it,
 * unchecked, typed as the OpenAPI document declares it: any value is
 * taken, and an attribute that is absent stays absent. A reader names it
 * so that `toResource`, which drops the attributes its schema does not
 * name, keeps it.
 *
 * @returns The schema.
 */
export function uncheckedSchema<TValue>(): z.ZodType<TValue> {
  return z
    .unknown()
    .optional()
    .pipe(z.custom<TValue>(() => true));
}
