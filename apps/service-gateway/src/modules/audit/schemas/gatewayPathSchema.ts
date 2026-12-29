import { z } from "zod";

/** Path parameters of the operations on a gateway (`/v1/gateways/{id}/…`); its id is the tenant's. */
export const gatewayPathSchema = z.object({ id: z.string() });
