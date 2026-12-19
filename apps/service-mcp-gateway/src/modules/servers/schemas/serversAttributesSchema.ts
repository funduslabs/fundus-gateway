import { z } from "zod";
import { credentialModes } from "../../../constants/credentialModes.ts";
import { discoveryNextSteps } from "../../../constants/discoveryNextSteps.ts";
import { serverStatuses } from "../constants/serverStatuses.ts";
import { serverOwnerSchema } from "../../../schemas/serverOwnerSchema.ts";

/** zod twin of `ServersAttributes`: a server as the gateway answers it. */
export const serversAttributesSchema = z.strictObject({
  name: z.string(),
  description: z.string(),
  url: z.string(),
  prefix: z.string(),
  owner: serverOwnerSchema,
  credentialMode: z.enum(credentialModes),
  status: z.enum(serverStatuses),
  observed: z.boolean(),
  discoveryNextStep: z.enum(discoveryNextSteps).nullable(),
  discoveredAt: z.iso.datetime({ offset: true }).nullable(),
  statusReason: z.string().max(500).nullable(),
  template: z.strictObject({ id: z.string(), version: z.int().positive() }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});
