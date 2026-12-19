import { z } from "zod";

/** `data` of `platform.user.deleted` and `platform.user.deactivated`. */
export const userEventDataSchema = z.looseObject({ userId: z.uuid() });
