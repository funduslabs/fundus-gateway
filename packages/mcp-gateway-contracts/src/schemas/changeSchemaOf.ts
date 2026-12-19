import { z } from "zod";

/**
 * zod schema of the old and the new value of a setting.
 *
 * @param value - The zod schema of the setting's value.
 * @returns The zod schema of `{ from, to }`, both of `value`.
 */
export function changeSchemaOf<TValue extends z.ZodType>(
  value: TValue,
): z.ZodObject<{ from: TValue; to: TValue }, z.core.$strict> {
  return z.strictObject({ from: value, to: value });
}
