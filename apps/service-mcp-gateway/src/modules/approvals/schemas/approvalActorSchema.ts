import { z } from "zod";

/**
 * zod twin of `ApprovalActor`: a principal of the platform that asked,
 * decided or withdrew, or the gateway itself (`system`, id
 * `fundus-mcp-gateway`), which asks for the approval of a definition its
 * check found and withdraws a request whose definition changed again.
 */
export const approvalActorSchema = z.strictObject({
  type: z.enum(["user", "service_account", "system"]),
  id: z.string(),
});
