import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `virtual_servers`
// use (see `components.get.ts`); zod twins in `src/modules/virtual_servers/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module virtual_servers; always 404",
    $global: {
      components: {
        schemas: {
          VirtualServerTool: {
            type: "object",
            required: ["toolId", "serverId", "name", "exposedName", "available"],
            properties: {
              toolId: { $ref: "#/components/schemas/Id" },
              serverId: { $ref: "#/components/schemas/Id" },
              name: { type: "string", description: "The tool's name at its server." },
              exposedName: {
                type: "string",
                description:
                  "The name clients of the virtual server see, `<prefix>__<name>` (ADR 0002 §3), stored when the tool was selected.",
              },
              available: {
                type: "boolean",
                description:
                  "Whether the tool is offered: its server is `approved` and still lists it. A tool of a blocked, rejected or removed server stays selected, but it is neither listed nor callable.",
              },
            },
          },
          VirtualServersAttributes: {
            type: "object",
            required: ["name", "slug", "description", "tools", "createdAt", "updatedAt"],
            properties: {
              name: { type: "string", minLength: 1, maxLength: 100 },
              slug: {
                type: "string",
                pattern: "^[a-z][a-z0-9-]{0,62}$",
                description:
                  "The path segment of the MCP URL `https://{tenantHost}/api/mcp-gateway/mcp/{slug}`, unique in the tenant and immutable.",
              },
              description: { type: "string", maxLength: 1000 },
              tools: {
                type: "array",
                items: { $ref: "#/components/schemas/VirtualServerTool" },
                description: "The selected tools, by exposed name.",
              },
              createdAt: { $ref: "#/components/schemas/Timestamp", readOnly: true },
              updatedAt: { $ref: "#/components/schemas/Timestamp", readOnly: true },
            },
          },
          VirtualServers: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "virtual-servers" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/VirtualServersAttributes" },
            },
          },
          VirtualServersDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/VirtualServers" } },
          },
          VirtualServersListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/VirtualServers" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          VirtualServersCreateDocument: {
            type: "object",
            required: ["data"],
            additionalProperties: false,
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "virtual-servers" },
                  attributes: {
                    type: "object",
                    required: ["name", "slug"],
                    additionalProperties: false,
                    properties: {
                      name: {
                        type: "string",
                        minLength: 1,
                        maxLength: 100,
                        pattern: "^[^\\u0000]*\\S[^\\u0000]*$",
                        description: "Not blank, no NUL; leading and trailing white space is removed.",
                      },
                      slug: { type: "string", pattern: "^[a-z][a-z0-9-]{0,62}$" },
                      description: {
                        type: "string",
                        maxLength: 1000,
                        pattern: "^[^\\u0000]*$",
                        description: "Empty when left out.",
                      },
                      tools: {
                        type: "array",
                        maxItems: 500,
                        uniqueItems: true,
                        description:
                          "None when left out. The selected tools, each once, by id (`listServerTools`). The list replaces the stored selection. A tool not selected yet must be a tool of the tenant whose server is `approved`; a tool selected already may stay although its server is no longer available.",
                        items: {
                          type: "object",
                          required: ["toolId"],
                          additionalProperties: false,
                          properties: { toolId: { type: "string", pattern: "^tol_[0-9a-hjkmnp-tv-z]{26}$" } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          VirtualServersUpdateDocument: {
            type: "object",
            required: ["data"],
            additionalProperties: false,
            properties: {
              data: {
                type: "object",
                required: ["type", "id", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "virtual-servers" },
                  id: { type: "string", pattern: "^vsr_[0-9a-hjkmnp-tv-z]{26}$" },
                  attributes: {
                    type: "object",
                    additionalProperties: false,
                    description: "The attributes to change. `slug` is immutable, so it is not accepted.",
                    properties: {
                      name: {
                        type: "string",
                        minLength: 1,
                        maxLength: 100,
                        pattern: "^[^\\u0000]*\\S[^\\u0000]*$",
                        description: "Not blank, no NUL; leading and trailing white space is removed.",
                      },
                      description: { type: "string", maxLength: 1000, pattern: "^[^\\u0000]*$" },
                      tools: {
                        type: "array",
                        maxItems: 500,
                        uniqueItems: true,
                        description:
                          "The selected tools, each once, by id (`listServerTools`). The list replaces the stored selection. A tool not selected yet must be a tool of the tenant whose server is `approved`; a tool selected already may stay although its server is no longer available.",
                        items: {
                          type: "object",
                          required: ["toolId"],
                          additionalProperties: false,
                          properties: { toolId: { type: "string", pattern: "^tol_[0-9a-hjkmnp-tv-z]{26}$" } },
                        },
                      },
                    },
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
