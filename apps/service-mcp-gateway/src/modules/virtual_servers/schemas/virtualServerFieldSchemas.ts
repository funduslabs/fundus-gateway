import { z } from "zod";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";
import { maxVirtualServerTools } from "../virtualServerConstants.ts";

/** A tool id, `tol_` and 26 characters of lowercase Crockford base32 (`createId`). */
const toolIdSchema = z.string().regex(/^tol_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a tool id.");

/** Why a text is refused: PostgreSQL cannot store it. */
const UNSTORABLE = "Must not hold NUL or an unpaired surrogate.";

/** The writable attributes of a virtual server, shared by the create and update documents. */
export const virtualServerFieldSchemas = {
  /** Display name: at most 100 characters as sent, not blank. */
  name: z
    .string()
    .max(100)
    .trim()
    .min(1)
    .refine((name) => !isUnstorableText(name), UNSTORABLE),
  /** What the virtual server is for. */
  description: z
    .string()
    .max(1000)
    .refine((description) => !isUnstorableText(description), UNSTORABLE),
  /** The selected tools, each once; the list replaces the stored one. */
  tools: z
    .array(z.strictObject({ toolId: toolIdSchema }))
    .max(maxVirtualServerTools)
    .superRefine((tools, context) => {
      const seen = new Set<string>();
      for (const [index, tool] of tools.entries()) {
        if (seen.has(tool.toolId)) {
          context.addIssue({ code: "custom", path: [index, "toolId"], message: "Must be selected once." });
        }
        seen.add(tool.toolId);
      }
    }),
};

/**
 * The slug, the path segment of the MCP URL: a lowercase letter, then
 * lowercase letters, digits and `-`, 1 to 63 characters (ADR 0012 §2).
 */
export const virtualServerSlugSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]{0,62}$/u,
    "Must start with a lowercase letter, then lowercase letters, digits or -, at most 63.",
  );
