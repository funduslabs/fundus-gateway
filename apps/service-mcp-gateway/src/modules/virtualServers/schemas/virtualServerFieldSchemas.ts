import { z } from "zod";
import { isUnstorableText } from "../../../services/isUnstorableText.ts";
import { MAX_VIRTUAL_SERVER_TOOLS } from "../constants/MAX_VIRTUAL_SERVER_TOOLS.ts";

/** A tool id, a UUIDv7. */
const toolIdSchema = z.uuidv7("Must be a tool id.");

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
    .max(MAX_VIRTUAL_SERVER_TOOLS)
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
