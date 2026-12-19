import { z } from "zod";
import { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";
import { DISCOVERY_NEXT_STEPS } from "../../../constants/DISCOVERY_NEXT_STEPS.ts";
import { SERVER_STATUSES } from "../constants/SERVER_STATUSES.ts";
import { serverOwnerSchema } from "../../../schemas/serverOwnerSchema.ts";

/** zod twin of `ServersAttributes`: a server as the gateway answers it. */
export const serversAttributesSchema = z.strictObject({
  name: z.string(),
  description: z.string(),
  url: z.string(),
  prefix: z.string(),
  owner: serverOwnerSchema,
  credentialMode: z.enum(CREDENTIAL_MODES),
  status: z.enum(SERVER_STATUSES),
  observed: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
  discoveryNextStep: z.enum(DISCOVERY_NEXT_STEPS).nullable(),
  discoveredAt: z.iso.datetime({ offset: true }).nullable(),
  statusReason: z.string().max(500).nullable(),
  template: z.strictObject({ id: z.string(), version: z.int().positive() }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});
