import { z } from "zod";
import type { IToolPermissionSubject } from "../interfaces/IToolPermissionSubject.ts";

/** A user or service account as the gateway names it: who triggered a kill switch, whom a check asked about. */
export const principalSchema: z.ZodType<IToolPermissionSubject> = z.object({
  type: z.enum(["user", "service_account"]),
  id: z.string(),
});
