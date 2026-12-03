import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `permissions` use
// (see `components.get.ts`); zod twins in `src/modules/permissions/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module permissions; always 404",
    $global: {
      components: {
        schemas: {
          PermissionSubject: {
            type: "object",
            description:
              "Who receives the grant (ADR 0001 §5): a user, a service account or a team of the organization. A team grant reaches the team's direct members, with `includeSubteams` the members of its subteams at any depth too; `includeSubteams` is `false` for anyone else.",
            required: ["type", "id"],
            additionalProperties: false,
            properties: {
              type: { type: "string", enum: ["user", "service_account", "team"] },
              id: {
                type: "string",
                description: "A user id (`usr_…`), service account id (`sac_…`) or team id (`tea_…`).",
                pattern: "^(usr|sac|tea)_[0-9a-hjkmnp-tv-z]{26}$",
              },
              includeSubteams: { type: "boolean", default: false },
            },
          },
          PermissionsAttributes: {
            type: "object",
            required: ["access", "subject", "status", "createdAt"],
            properties: {
              access: {
                type: "string",
                enum: ["tools", "prompts", "resources", "sampling"],
                description:
                  "What the grant gives: on a server, its approved tools (also those added later), prompts, resources, or answering its sampling requests; on a tool, calling it (`tools`).",
              },
              subject: { $ref: "#/components/schemas/PermissionSubject" },
              status: {
                type: "string",
                enum: ["active", "revoking"],
                readOnly: true,
                description:
                  "`active`, or `revoking` from a revocation until SpiceDB confirmed the deletion of the relationship; the grant then disappears. A grant that stays `revoking` is revoked again with its current `ETag`.",
              },
              createdAt: { $ref: "#/components/schemas/Timestamp" },
            },
          },
          Permissions: {
            type: "object",
            description:
              "A grant: a relationship in SpiceDB, shown as a resource. Creating one grants, deleting one revokes; a grant is never changed.",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "permissions" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/PermissionsAttributes" },
              relationships: {
                type: "object",
                required: ["server", "tool"],
                properties: {
                  server: {
                    type: "object",
                    required: ["data"],
                    description: "The server granted on, or the server of the tool granted on.",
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
                    description: "The tool granted on; `null` for a server.",
                    properties: {
                      data: {
                        anyOf: [
                          {
                            type: "object",
                            required: ["type", "id"],
                            properties: {
                              type: { type: "string", const: "tools" },
                              id: { $ref: "#/components/schemas/Id" },
                            },
                          },
                          { type: "null" },
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
          PermissionsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Permissions" } },
          },
          PermissionsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Permissions" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          PermissionsCreateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes", "relationships"],
                properties: {
                  type: { type: "string", const: "permissions" },
                  attributes: {
                    type: "object",
                    required: ["access", "subject"],
                    additionalProperties: false,
                    properties: {
                      access: {
                        type: "string",
                        enum: ["tools", "prompts", "resources", "sampling"],
                        description: "`tools` only for a grant on a tool.",
                      },
                      subject: { $ref: "#/components/schemas/PermissionSubject" },
                    },
                  },
                  relationships: {
                    type: "object",
                    description: "Exactly one of `server` and `tool`: what the grant is on.",
                    additionalProperties: false,
                    minProperties: 1,
                    maxProperties: 1,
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
                        properties: {
                          data: {
                            type: "object",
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
            },
          },
          ToolPermissionChecksDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "id", "attributes", "relationships"],
                properties: {
                  type: { type: "string", const: "tool-permission-checks" },
                  id: {
                    type: "string",
                    description: "`<tool id>:<subject id>`; the answer is computed, not stored.",
                  },
                  attributes: {
                    type: "object",
                    required: ["subject", "allowed", "call", "granted", "available", "admitted"],
                    properties: {
                      subject: {
                        type: "object",
                        required: ["type", "id"],
                        properties: {
                          type: { type: "string", enum: ["user", "service_account"] },
                          id: { type: "string" },
                        },
                      },
                      allowed: {
                        type: "boolean",
                        description:
                          "What the gateway enforces for a `tools/call`: `call`, or `tool#admit` (the tool available) while its server is in observe mode in PostgreSQL and SpiceDB (ADR 0026 §2).",
                      },
                      call: {
                        type: "boolean",
                        description: "Granted and available (`tool#call`).",
                      },
                      granted: {
                        type: "boolean",
                        description:
                          "Holds a grant on the tool or on its server's tools, directly or through a team.",
                      },
                      available: {
                        type: "boolean",
                        description:
                          "The tool is approved and neither it nor its server is stopped, and the subject is admitted (`tool#available`).",
                      },
                      admitted: {
                        type: "boolean",
                        description:
                          "May use the gateway (`mcp_gateway.use`) and is not stopped as a person (`gateway#admitted`).",
                      },
                    },
                  },
                  relationships: {
                    type: "object",
                    required: ["tool"],
                    properties: {
                      tool: {
                        type: "object",
                        required: ["data"],
                        properties: {
                          data: {
                            type: "object",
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
            },
          },
        },
        responses: {
          RelationshipsNotApplied: {
            description:
              "The change is stored and its event emitted, but SpiceDB has not applied it yet (`code`: `relationships_not_applied`); the gateway keeps applying it. Read the resource or check the access again before relying on it: a grant is listed although it may not hold yet (granting it again is a `409`), a revoked grant stays `revoking` until the deletion is applied (revoking it again queues the deletion again); a triggered kill switch already refuses its server's or tool's calls but may not stop a person yet, and a released one stays `releasing`, still stopping its target, until the deletion is applied (releasing it again queues the deletion again).",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
