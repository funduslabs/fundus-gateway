import { z } from "zod";

/** The server prefix: a lowercase letter, then lowercase letters, digits and `-`, 1 to 20 characters. */
export const serverPrefixSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]{0,19}$/u,
    "Must start with a lowercase letter, then lowercase letters, digits or -, at most 20.",
  );
