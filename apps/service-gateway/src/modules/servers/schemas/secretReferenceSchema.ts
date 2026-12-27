import { parseSecretUri } from "@fundusstack/platform-sdk/secrets";
import { z } from "zod";

/** zod twin of `SecretReference`: the reference of a platform secret, kept as its text. The message never repeats it. */
export const secretReferenceSchema = z
  .string()
  .max(1024)
  .refine(
    (reference) => parseSecretUri(reference) !== undefined,
    "Must be the reference of a platform secret: secret://<folder>/<NAME>.",
  );
