/** The fields a log entry may carry about a caught error. */
export type ErrorFields = {
  readonly error: {
    readonly name: string;
    readonly code?: string;
    readonly stack?: string;
  };
};

/**
 * What a log entry says about a caught error: its `name`, its `code` and
 * its stack trace, never its message or the error object, whose text a
 * driver or library may fill with addresses, values or names. The first
 * line of `stack` repeats the message, so only the frames are kept.
 */
export function errorFieldsOf(error: unknown): ErrorFields {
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
