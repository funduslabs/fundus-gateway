import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `kill_switches`
// use (see `components.get.ts`); zod twins in `src/modules/kill_switches/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module kill_switches; always 404",
    $global: {
      components: {
        schemas: {
          KillSwitchPerson: {
            type: "object",
            description:
              "A person stopped by a kill switch: a user or a service account of the organization.",
            required: ["type", "id"],
            additionalProperties: false,
            properties: {
              type: { type: "string", enum: ["user", "service_account"] },
              id: {
                type: "string",
                description: "A user id (`usr_…`) or service account id (`sac_…`).",
                pattern: "^(usr|sac)_[0-9a-hjkmnp-tv-z]{26}$",
              },
            },
          },
          KillSwitchPrincipal: {
            type: "object",
            description: "The user or service account that triggered or released a kill switch.",
            required: ["type", "id"],
            properties: {
              type: { type: "string", enum: ["user", "service_account"] },
              id: { type: "string" },
            },
          },
          KillSwitchReason: {
            type: "string",
            minLength: 1,
            maxLength: 1000,
            description:
              "Why: not blank after trimming, at most 1000 characters. Kept with the kill switch and shown only to holders of `mcp_gateway.use_kill_switch`; never part of an event, an MCP refusal or the audit log.",
          },
          KillSwitchesAttributes: {
            type: "object",
            required: [
              "scope",
              "person",
              "reason",
              "status",
              "triggeredAt",
              "triggeredBy",
              "releaseReason",
              "releasedAt",
              "releasedBy",
            ],
            properties: {
              scope: {
                type: "string",
                enum: ["server", "tool", "person"],
                description:
                  "What it stops: a server (every tool of it), a tool, or a person (every request of theirs through the gateway).",
              },
              person: {
                description: "The stopped person; `null` unless the scope is `person`.",
                anyOf: [{ $ref: "#/components/schemas/KillSwitchPerson" }, { type: "null" }],
              },
              reason: { $ref: "#/components/schemas/KillSwitchReason" },
              status: {
                type: "string",
                enum: ["active", "releasing", "released"],
                readOnly: true,
                description:
                  "`active` from the trigger; `releasing` from a release until SpiceDB confirmed the deletion of its relationships, and still stopping its target; then `released`. A kill switch that stays `releasing` is released again.",
              },
              triggeredAt: { $ref: "#/components/schemas/Timestamp" },
              triggeredBy: { $ref: "#/components/schemas/KillSwitchPrincipal" },
              releaseReason: {
                description: "Why it was released; `null` while it is active.",
                anyOf: [{ $ref: "#/components/schemas/KillSwitchReason" }, { type: "null" }],
              },
              releasedAt: {
                description: "When its release was asked for; `null` while it is active.",
                anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
              },
              releasedBy: {
                description: "Who released it; `null` while it is active.",
                anyOf: [{ $ref: "#/components/schemas/KillSwitchPrincipal" }, { type: "null" }],
              },
            },
          },
          KillSwitches: {
            type: "object",
            description:
              "A kill switch (ADR 0001 §6): `blocked` relationships in SpiceDB, shown as a resource with who triggered and released it, when and why. Triggering creates one, releasing ends it; it stays listed afterwards.",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "kill-switches" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/KillSwitchesAttributes" },
              relationships: {
                type: "object",
                required: ["server", "tool"],
                properties: {
                  server: {
                    type: "object",
                    required: ["data"],
                    description:
                      "The stopped server, or the server of the stopped tool; `null` for a person.",
                    properties: {
                      data: {
                        anyOf: [
                          {
                            type: "object",
                            required: ["type", "id"],
                            properties: {
                              type: { type: "string", const: "servers" },
                              id: { $ref: "#/components/schemas/Id" },
                            },
                          },
                          { type: "null" },
                        ],
                      },
                    },
                  },
                  tool: {
                    type: "object",
                    required: ["data"],
                    description: "The stopped tool; `null` unless the scope is `tool`.",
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
          KillSwitchesDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/KillSwitches" } },
          },
          KillSwitchesListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/KillSwitches" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          KillSwitchesCreateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes"],
                description:
                  "A `server` kill switch names `relationships.server`, a `tool` kill switch `relationships.tool`, a `person` kill switch `attributes.person`; nothing else.",
                properties: {
                  type: { type: "string", const: "kill-switches" },
                  attributes: {
                    type: "object",
                    required: ["scope", "reason"],
                    additionalProperties: false,
                    properties: {
                      scope: { type: "string", enum: ["server", "tool", "person"] },
                      reason: { $ref: "#/components/schemas/KillSwitchReason" },
                      person: { $ref: "#/components/schemas/KillSwitchPerson" },
                    },
                  },
                  relationships: {
                    type: "object",
                    additionalProperties: false,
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
          ReleaseKillSwitchDocument: {
            type: "object",
            required: ["meta"],
            properties: {
              meta: {
                type: "object",
                required: ["reason"],
                additionalProperties: false,
                properties: { reason: { $ref: "#/components/schemas/KillSwitchReason" } },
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
