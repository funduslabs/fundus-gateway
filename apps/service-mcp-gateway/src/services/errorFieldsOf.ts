import type { IErrorFields } from "../interfaces/IErrorFields.ts";

/**
 * What a log entry says about a caught error: its `name`, its `code` and
 * its stack trace, never its message or the error object, whose text a
 * driver or library may fill with addresses, values or names. The first
 * line of `stack` repeats the message, so only the frames are kept.
 *
 * @param error - The caught value, an error or anything else that was thrown.
 * @returns The `error` field; for a value that is no object only its `typeof` as the name.
 */
export function errorFieldsOf(error: unknown): IErrorFields {
  if (typeof error !== "object" || error === null) return { error: { name: typeof error } };
  const name = "name" in error && typeof error.name === "string" ? error.name : "unknown";
  const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
  const stack = "stack" in error && typeof error.stack === "string" ? framesOf(error.stack) : undefined;
  return {
    error: {
      name,
      ...(code === undefined ? {} : { code }),
      ...(stack === undefined || stack === "" ? {} : { stack }),
    },
  };
}

/** The frames of a V8 stack trace, without the leading `<name>: <message>` lines. */
function framesOf(stack: string): string {
  return stack
    .split("\n")
    .filter((line) => line.trimStart().startsWith("at "))
    .join("\n");
}
