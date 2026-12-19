import { eventEnvelopeSchema } from "@fundusstack/core";

/** A platform event as the platform delivers it: the plain envelope of its webhooks. */
export const platformEventSchema = eventEnvelopeSchema;
