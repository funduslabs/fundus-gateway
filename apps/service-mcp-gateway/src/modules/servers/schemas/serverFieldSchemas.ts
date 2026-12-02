import { z } from "zod";

/** The writable attributes of a server, shared by the create and update documents. */
export const serverFieldSchemas = {
  /** Display name. */
  name: z.string().trim().min(1).max(100),
  /** What the server offers. */
  description: z.string().max(1000),
  /**
   * The MCP endpoint; whether its scheme and address may be reached is
   * checked when it is called (`422`). No query: the URL is shown to every
   * console reader, and credentials belong in the credential configuration.
   */
  url: z
    .url()
    .max(2048)
    // Only a URL that parses is checked here; `.url()` reports one that does not.
    .refine(
      (url) => !URL.canParse(url) || !url.includes("?"),
      "Must not have a query; credentials are configured separately.",
    ),
};

/** The server prefix (ADR 0002 §3.2): a lowercase letter, then lowercase letters, digits and `-`, 1 to 20 characters. */
export const serverPrefixSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]{0,19}$/u,
    "Must start with a lowercase letter, then lowercase letters, digits or -, at most 20.",
  );
