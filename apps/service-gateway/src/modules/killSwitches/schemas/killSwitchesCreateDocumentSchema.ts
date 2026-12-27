import { z } from "zod";
import { KILL_SWITCH_SCOPES } from "../../../constants/KILL_SWITCH_SCOPES.ts";
import { killSwitchPersonSchema } from "./killSwitchPersonSchema.ts";
import { killSwitchReasonSchema } from "./killSwitchReasonSchema.ts";

/**
 * zod twin of `KillSwitchesCreateDocument`: the request body of
 * `createKillSwitch`. A server or tool kill switch names its target in
 * `relationships`, a person kill switch in `attributes.person`; nothing
 * else.
 */
export const killSwitchesCreateDocumentSchema = z.strictObject({
  data: z
    .strictObject({
      type: z.literal("kill-switches"),
      attributes: z.strictObject({
        scope: z.enum(KILL_SWITCH_SCOPES),
        reason: killSwitchReasonSchema,
        person: killSwitchPersonSchema.optional(),
      }),
      relationships: z
        .strictObject({
          server: z
            .strictObject({
              data: z.strictObject({
                type: z.literal("servers"),
                id: z.uuidv7("Must be a server id."),
              }),
            })
            .optional(),
          tool: z
            .strictObject({
              data: z.strictObject({
                type: z.literal("tools"),
                id: z.uuidv7("Must be a tool id."),
              }),
            })
            .optional(),
        })
        .optional(),
    })
    .superRefine((data, context) => {
      const { scope, person } = data.attributes;
      const { server, tool } = data.relationships ?? {};
      const expected = {
        server: { server: true, tool: false, person: false },
        tool: { server: false, tool: true, person: false },
        person: { server: false, tool: false, person: true },
      }[scope];
      const present = {
        server: server !== undefined,
        tool: tool !== undefined,
        person: person !== undefined,
      };
      for (const field of ["server", "tool", "person"] as const) {
        if (present[field] === expected[field]) continue;
        context.addIssue({
          code: "custom",
          path: field === "person" ? ["attributes", "person"] : ["relationships", field],
          message: expected[field]
            ? `Is required for the scope ${scope}.`
            : `Must be absent for the scope ${scope}.`,
        });
      }
    }),
});
