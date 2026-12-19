import { z } from "zod";
import { reidentificationCloseReasons } from "../constants/reidentificationCloseReasons.ts";
import { reidentificationStatuses } from "../constants/reidentificationStatuses.ts";
import { reidentificationActorSchema } from "./reidentificationActorSchema.ts";

const time = z.iso.datetime({ offset: true });

/** zod twin of `ReidentificationsAttributes`: a re-identification as the gateway answers it. */
export const reidentificationsAttributesSchema = z.strictObject({
  status: z.enum(reidentificationStatuses),
  closeReason: z.enum(reidentificationCloseReasons).nullable(),
  pseudonym: z.string(),
  reason: z.string(),
  requester: reidentificationActorSchema,
  decision: z
    .strictObject({
      approver: reidentificationActorSchema,
      outcome: z.enum(["approved", "rejected"]),
      comment: z.string().nullable(),
      decidedAt: time,
    })
    .nullable(),
  createdAt: time,
  approvedAt: time.nullable(),
  revealedAt: time.nullable(),
  closedAt: time.nullable(),
  expiresAt: time.nullable(),
});
