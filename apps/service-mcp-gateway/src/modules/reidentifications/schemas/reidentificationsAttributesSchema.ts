import { z } from "zod";
import { REIDENTIFICATION_CLOSE_REASONS } from "../constants/REIDENTIFICATION_CLOSE_REASONS.ts";
import { REIDENTIFICATION_STATUSES } from "../constants/REIDENTIFICATION_STATUSES.ts";
import { reidentificationActorSchema } from "./reidentificationActorSchema.ts";

const time = z.iso.datetime({ offset: true });

/** zod twin of `ReidentificationsAttributes`: a re-identification as the gateway answers it. */
export const reidentificationsAttributesSchema = z.strictObject({
  status: z.enum(REIDENTIFICATION_STATUSES),
  closeReason: z.enum(REIDENTIFICATION_CLOSE_REASONS).nullable(),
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
