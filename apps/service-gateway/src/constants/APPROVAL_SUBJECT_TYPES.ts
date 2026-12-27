/**
 * The resource types an approval request can be about: a server with the
 * tools its discovery listed, or one tool whose definition was
 * added or changed after its server was approved. Prompts
 * follow with their discovery.
 */
export const APPROVAL_SUBJECT_TYPES = ["servers", "tools"] as const;
