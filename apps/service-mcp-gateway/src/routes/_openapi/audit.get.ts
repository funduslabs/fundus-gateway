import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../services/answerNotFound.ts";

// The OpenAPI components only the operations of the module `audit` use
// (see `components.get.ts`); zod twins in `src/modules/audit/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module audit; always 404",
    $global: {
      components: {
        schemas: {
          WouldBeDenials: {
            type: "object",
            description:
              "The would-be denials of one tool, or of one server with all its tools, in the time range: calls observe mode let through without `mcp_gateway/tool#call`. The id is the tool's id, or the server's when counted by server.",
            required: ["type", "id", "attributes", "relationships"],
            additionalProperties: false,
            properties: {
              type: { type: "string", const: "would-be-denials" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: {
                type: "object",
                required: ["calls", "people", "toolName", "firstCalledAt", "lastCalledAt"],
                additionalProperties: false,
                properties: {
                  calls: { type: "integer", minimum: 0 },
                  people: {
                    type: "integer",
                    minimum: 0,
                    description: "Distinct callers, counted by pseudonym or service account.",
                  },
                  toolName: {
                    type: ["string", "null"],
                    description:
                      "The tool's name at its server as last recorded; `null` when counted by server.",
                  },
                  firstCalledAt: { $ref: "#/components/schemas/Timestamp" },
                  lastCalledAt: { $ref: "#/components/schemas/Timestamp" },
                },
              },
              relationships: {
                type: "object",
                required: ["server", "tool"],
                additionalProperties: false,
                properties: {
                  server: {
                    type: "object",
                    required: ["data"],
                    properties: {
                      data: {
                        type: "object",
                        required: ["type", "id"],
                        properties: {
                          type: { type: "string", const: "servers" },
                          id: { $ref: "#/components/schemas/Id" },
                        },
                      },
                    },
                  },
                  tool: {
                    type: "object",
                    required: ["data"],
                    description: "The tool; `null` when counted by server.",
                    properties: {
                      data: {
                        type: ["object", "null"],
                        required: ["type", "id"],
                        properties: {
                          type: { type: "string", const: "tools" },
                          id: { $ref: "#/components/schemas/Id" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          WouldBeDenialsListDocument: {
            type: "object",
            required: ["data", "links", "meta"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/WouldBeDenials" } },
              links: { $ref: "#/components/schemas/ListLinks" },
              meta: {
                type: "object",
                description: "The range and grouping counted, and the totals over all groups.",
                required: ["from", "to", "groupBy", "calls", "people", "tools", "servers", "truncated"],
                additionalProperties: false,
                properties: {
                  from: { $ref: "#/components/schemas/Timestamp" },
                  to: { $ref: "#/components/schemas/Timestamp" },
                  groupBy: { type: "string", enum: ["tool", "server"] },
                  calls: { type: "integer", minimum: 0 },
                  people: {
                    type: "integer",
                    minimum: 0,
                    description: "Distinct callers over all groups, counted by pseudonym or service account.",
                  },
                  tools: { type: "integer", minimum: 0 },
                  servers: { type: "integer", minimum: 0 },
                  truncated: {
                    type: "boolean",
                    description: "Whether more than the 1000 groups that are paged had would-be denials.",
                  },
                },
              },
            },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
