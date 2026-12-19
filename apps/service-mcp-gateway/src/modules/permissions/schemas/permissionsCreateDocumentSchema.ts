import { z } from "zod";
import { accesses } from "../constants/accesses.ts";
import { serverIdSchema } from "./serverIdSchema.ts";
import { toolIdSchema } from "./toolIdSchema.ts";
import { permissionSubjectSchema } from "./permissionSubjectSchema.ts";

/**
 * zod twin of `PermissionsCreateDocument`: the request body of
 * `createPermission`. The grant is on exactly one of `server` and `tool`; a
 * tool grant gives `tools` only.
 */
export const permissionsCreateDocumentSchema = z.strictObject({
  data: z
    .strictObject({
      type: z.literal("permissions"),
      attributes: z.strictObject({
        access: z.enum(accesses),
        subject: permissionSubjectSchema,
      }),
      relationships: z.strictObject({
        server: z
          .strictObject({ data: z.strictObject({ type: z.literal("servers"), id: serverIdSchema }) })
          .optional(),
        tool: z
          .strictObject({ data: z.strictObject({ type: z.literal("tools"), id: toolIdSchema }) })
          .optional(),
      }),
    })
    .superRefine((data, context) => {
      const { server, tool } = data.relationships;
      if ((server === undefined) === (tool === undefined)) {
        context.addIssue({
          code: "custom",
          path: ["relationships"],
          message: "Must name exactly one of server and tool.",
        });
      }
      if (tool !== undefined && data.attributes.access !== "tools") {
        context.addIssue({
          code: "custom",
          path: ["attributes", "access"],
          message: "A grant on a tool gives tools only.",
        });
      }
    }),
});
