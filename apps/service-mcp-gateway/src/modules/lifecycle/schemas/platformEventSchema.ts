import { eventEnvelopeSchema } from "@fundusstack/core";
import { z } from "zod";

/** A platform event as the platform delivers it: the plain envelope of its webhooks. */
export const platformEventSchema = eventEnvelopeSchema;

/** `data` of `platform.user.deleted` and `platform.user.deactivated`. */
export const userEventDataSchema = z.looseObject({ userId: z.uuid() });
