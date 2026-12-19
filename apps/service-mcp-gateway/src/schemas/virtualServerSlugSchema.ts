import { z } from "zod";

/**
 * The slug, the path segment of the MCP URL: a lowercase letter, then
 * lowercase letters, digits and `-`, 1 to 63 characters.
 */
export const virtualServerSlugSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]{0,62}$/u,
    "Must start with a lowercase letter, then lowercase letters, digits or -, at most 63.",
  );
