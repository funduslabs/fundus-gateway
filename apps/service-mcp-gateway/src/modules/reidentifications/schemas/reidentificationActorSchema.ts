import { z } from "zod";

/** zod twin of `ReidentificationActor`: a user who asked or decided; re-identification is for people only. */
export const reidentificationActorSchema = z.strictObject({ type: z.literal("user"), id: z.string() });
