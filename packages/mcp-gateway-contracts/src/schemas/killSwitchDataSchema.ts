import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** Which of the ids a kill switch of each scope carries. */
const SCOPE_FIELDS = {
  server: { serverId: true, toolId: false, promptId: false },
  tool: { serverId: true, toolId: true, promptId: false },
  prompt: { serverId: true, toolId: false, promptId: true },
  person: { serverId: false, toolId: false, promptId: false },
} as const;

/** The ids whose presence depends on the scope. */
const SCOPED_FIELDS = ["serverId", "toolId", "promptId"] as const;

/**
 * A kill switch. A person kill switch does not name the
 * person: the event carries its id and scope only, and the person is read
 * through the kill-switch API. No reason text.
 */
export const killSwitchDataSchema: z.ZodObject<
  {
    killSwitchId: z.ZodUUID;
    scope: z.ZodEnum<{ person: "person"; prompt: "prompt"; server: "server"; tool: "tool" }>;
    serverId: z.ZodOptional<z.ZodUUID>;
    toolId: z.ZodOptional<z.ZodUUID>;
    promptId: z.ZodOptional<z.ZodUUID>;
  },
  z.core.$strict
> = z
  .strictObject({
    killSwitchId: resourceIdSchema(),
    scope: z.enum(["server", "tool", "prompt", "person"]),
    /** The stopped server, or the server of the stopped tool or prompt. */
    serverId: resourceIdSchema().optional(),
    toolId: resourceIdSchema().optional(),
    promptId: resourceIdSchema().optional(),
  })
  .superRefine((data, context) => {
    const expected = SCOPE_FIELDS[data.scope];
    for (const field of SCOPED_FIELDS) {
      const isRequired = expected[field];
      if ((data[field] !== undefined) !== isRequired) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: isRequired
            ? `is required for scope ${data.scope}.`
            : `must be absent for scope ${data.scope}.`,
        });
      }
    }
  });
