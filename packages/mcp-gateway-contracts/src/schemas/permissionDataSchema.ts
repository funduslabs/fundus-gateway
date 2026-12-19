import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** What a grant on each object type may give. */
const GRANTABLE_ACCESS: Readonly<Record<"server" | "tool" | "prompt", readonly string[]>> = {
  server: ["tools", "prompts", "resources", "sampling"],
  tool: ["tools"],
  prompt: ["prompts"],
};

/**
 * A grant. It names its grantee: granting is an
 * administrative action.
 */
export const permissionDataSchema: z.ZodObject<
  {
    permissionId: z.ZodUUID;
    serverId: z.ZodUUID;
    objectType: z.ZodEnum<{ prompt: "prompt"; server: "server"; tool: "tool" }>;
    objectId: z.ZodUUID;
    access: z.ZodEnum<{ prompts: "prompts"; resources: "resources"; sampling: "sampling"; tools: "tools" }>;
    subjectType: z.ZodEnum<{ service_account: "service_account"; team: "team"; user: "user" }>;
    subjectId: z.ZodUUID;
    shouldIncludeSubteams: z.ZodBoolean;
  },
  z.core.$strict
> = z
  .strictObject({
    permissionId: resourceIdSchema(),
    /** The server of the object; for a server grant the object itself. */
    serverId: resourceIdSchema(),
    objectType: z.enum(["server", "tool", "prompt"]),
    objectId: resourceIdSchema(),
    access: z.enum(["tools", "prompts", "resources", "sampling"]),
    subjectType: z.enum(["user", "service_account", "team"]),
    /** The platform's id of the user, service account or team, a UUIDv7. */
    subjectId: resourceIdSchema(),
    /** A team grant reaches the members of its subteams too (`team#all_members`). */
    shouldIncludeSubteams: z.boolean(),
  })
  .superRefine((data, context) => {
    if (data.objectType === "server" && data.objectId !== data.serverId) {
      context.addIssue({
        code: "custom",
        path: ["objectId"],
        message: "must be serverId for a server grant.",
      });
    }
    if (!GRANTABLE_ACCESS[data.objectType].includes(data.access)) {
      context.addIssue({
        code: "custom",
        path: ["access"],
        message: `cannot be granted on a ${data.objectType}.`,
      });
    }
    if (data.shouldIncludeSubteams && data.subjectType !== "team") {
      context.addIssue({
        code: "custom",
        path: ["shouldIncludeSubteams"],
        message: "applies to teams only.",
      });
    }
  });
