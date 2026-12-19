import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../services/answerNotFound.ts";

// The OpenAPI components only the operations of the module `audit` use
// (see `components.get.ts`); zod twins in `src/modules/audit/schemas/`.
// Nitro reads this metadata statically, so it is one literal.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module audit; always 404",
    $global: {
      components: {
        parameters: {
          AuditFilterFrom: {
            name: "filter[from]",
            in: "query",
            schema: {
              type: "string",
              format: "date-time",
            },
            description: "Records started at or after this time (ISO 8601 with an offset).",
          },
          AuditFilterTo: {
            name: "filter[to]",
            in: "query",
            schema: {
              type: "string",
              format: "date-time",
            },
            description: "Records started before this time (ISO 8601 with an offset); after `filter[from]`.",
          },
          AuditFilterDecision: {
            name: "filter[decision]",
            in: "query",
            schema: {
              type: "string",
            },
            description: "Comma-separated decisions (`allowed`, `denied`, `observed`).",
          },
          AuditFilterReason: {
            name: "filter[reason]",
            in: "query",
            schema: {
              type: "string",
            },
            description:
              "Comma-separated reasons (`granted`, `permission_missing`, `awaiting_approval`, `stopped`, `server_unchecked`, `connection_missing`, `invalid_request`, `input_refused`).",
          },
          AuditFilterOutcome: {
            name: "filter[outcome]",
            in: "query",
            schema: {
              type: "string",
            },
            description:
              "Comma-separated outcomes (`succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned`, `unknown`).",
          },
          AuditFilterVirtualServer: {
            name: "filter[virtualServer]",
            in: "query",
            schema: {
              type: "string",
            },
            description: "Comma-separated virtual server ids.",
          },
          AuditFilterServer: {
            name: "filter[server]",
            in: "query",
            schema: {
              type: "string",
            },
            description: "Comma-separated server ids.",
          },
          AuditFilterTool: {
            name: "filter[tool]",
            in: "query",
            schema: {
              type: "string",
            },
            description: "Comma-separated tool ids.",
          },
          AuditFilterPrincipal: {
            name: "filter[principal]",
            in: "query",
            schema: {
              type: "string",
            },
            description: "Comma-separated principals: pseudonyms `psn_…` or service account ids.",
          },
          AuditFilterClient: {
            name: "filter[client]",
            in: "query",
            schema: {
              type: "string",
            },
            description:
              "Comma-separated client labels (`Client 1`, `Client 2`, …), as the records show them; never a client's id.",
          },
        },
        schemas: {
          AuditExplanation: {
            type: "object",
            description: 'Why the call was decided as it was, and the next step ("why was this blocked?").',
            required: ["rule", "permission", "summary", "nextStep"],
            additionalProperties: false,
            properties: {
              rule: {
                type: "string",
                enum: [
                  "granted",
                  "observe_mode",
                  "permission_missing",
                  "awaiting_approval",
                  "stopped",
                  "server_unchecked",
                  "connection_missing",
                  "invalid_request",
                  "input_refused",
                ],
                description:
                  "The rule that applied: the reason, or `observe_mode` for a call admitted only by observe mode. `stopped` is a kill switch or a blocked server; which one is not recorded.",
              },
              permission: {
                description: "The permission evaluated.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              summary: {
                type: "string",
                description: "What happened, in a sentence or two.",
              },
              nextStep: {
                description: "What to do about it; `null` for an allowed call.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
            },
          },
          AuditRecordsAttributes: {
            type: "object",
            required: [
              "tenantId",
              "startedAt",
              "finishedAt",
              "principalType",
              "principal",
              "client",
              "method",
              "itemType",
              "exposedName",
              "upstreamName",
              "definitionHash",
              "decision",
              "reason",
              "permission",
              "credentialKind",
              "outcome",
              "errorCode",
              "upstreamError",
              "rounds",
              "inputRequests",
              "durationMs",
              "upstreamDurationMs",
              "requestBytes",
              "responseBytes",
              "explanation",
            ],
            additionalProperties: false,
            properties: {
              tenantId: {
                type: "string",
                description: "The tenant of the record.",
              },
              startedAt: {
                $ref: "#/components/schemas/Timestamp",
              },
              finishedAt: {
                description: "When the record reached its final state; `null` while the call runs.",
                anyOf: [
                  {
                    $ref: "#/components/schemas/Timestamp",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              principalType: {
                type: "string",
                enum: ["user", "service_account"],
              },
              principal: {
                type: "string",
                description:
                  "A user's pseudonym `psn_…`, never their user id; a service account's id. Who is behind a pseudonym is revealed only through a re-identification with four eyes.",
              },
              client: {
                description:
                  "The MCP client of the call by its label in the tenant, `Client 1`, `Client 2`, … in the order the clients first appeared; `null` for a call without a client. Never the client's id or registered name, which can name a person: the id behind a label is revealed only through a re-identification with four eyes.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              method: {
                type: "string",
                enum: ["tools/call", "prompts/get", "resources/read", "completion/complete"],
              },
              itemType: {
                type: "string",
                enum: ["tool", "prompt", "resource"],
              },
              exposedName: {
                description: "The exposed name (`jira__create_issue`); `null` for resources.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamName: {
                description: "The upstream name of the tool or prompt.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              definitionHash: {
                description: "The pinned definition hash the call was served under.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              decision: {
                type: "string",
                enum: ["allowed", "denied", "observed"],
                description:
                  "`observed`: admitted only because the server is in observe mode (a would-be denial).",
              },
              reason: {
                type: "string",
                enum: [
                  "granted",
                  "permission_missing",
                  "awaiting_approval",
                  "stopped",
                  "server_unchecked",
                  "connection_missing",
                  "invalid_request",
                  "input_refused",
                ],
              },
              permission: {
                description: "The per-object permission evaluated, e.g. `mcp_gateway/tool#call`.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              credentialKind: {
                anyOf: [
                  {
                    type: "string",
                    enum: ["personal", "shared", "none"],
                  },
                  {
                    type: "null",
                  },
                ],
              },
              outcome: {
                description: "How the call ended; `null` while it runs.",
                anyOf: [
                  {
                    type: "string",
                    enum: ["succeeded", "failed", "denied", "timed_out", "cancelled", "abandoned", "unknown"],
                  },
                  {
                    type: "null",
                  },
                ],
              },
              errorCode: {
                description: "The JSON-RPC code the client got.",
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamError: {
                type: "boolean",
              },
              rounds: {
                type: "integer",
              },
              inputRequests: {
                type: "array",
                description: "The input requests of the call, never their fields.",
                items: {
                  type: "object",
                  required: ["type", "mode", "disposition"],
                  additionalProperties: false,
                  properties: {
                    type: {
                      type: "string",
                      enum: ["elicitation", "sampling", "other"],
                    },
                    mode: {
                      type: ["string", "null"],
                    },
                    disposition: {
                      type: "string",
                      enum: ["accepted", "declined", "cancelled", "refused"],
                    },
                  },
                },
              },
              durationMs: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamDurationMs: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              requestBytes: {
                type: "integer",
              },
              responseBytes: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              explanation: {
                $ref: "#/components/schemas/AuditExplanation",
              },
            },
          },
          AuditRecords: {
            type: "object",
            description:
              "The audit record of one call: who as a pseudonym or service account, on which virtual server, server and item, the decision and why, and how the call ended; never arguments, results, the client or a user id.",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: {
                type: "string",
                const: "audit-records",
              },
              id: {
                $ref: "#/components/schemas/Id",
              },
              attributes: {
                $ref: "#/components/schemas/AuditRecordsAttributes",
              },
              relationships: {
                type: "object",
                required: ["virtualServer", "server", "tool", "prompt"],
                properties: {
                  virtualServer: {
                    type: "object",
                    required: ["data"],
                    description: "The virtual server of the call.",
                    properties: {
                      data: {
                        type: "object",
                        required: ["type", "id"],
                        properties: {
                          type: {
                            type: "string",
                            const: "virtual-servers",
                          },
                          id: {
                            $ref: "#/components/schemas/Id",
                          },
                        },
                      },
                    },
                  },
                  server: {
                    type: "object",
                    required: ["data"],
                    description: "The server of the item; `null` when the call ended before it was known.",
                    properties: {
                      data: {
                        anyOf: [
                          {
                            type: "object",
                            required: ["type", "id"],
                            properties: {
                              type: {
                                type: "string",
                                const: "servers",
                              },
                              id: {
                                $ref: "#/components/schemas/Id",
                              },
                            },
                          },
                          {
                            type: "null",
                          },
                        ],
                      },
                    },
                  },
                  tool: {
                    type: "object",
                    required: ["data"],
                    description: "The tool called; `null` for other items.",
                    properties: {
                      data: {
                        anyOf: [
                          {
                            type: "object",
                            required: ["type", "id"],
                            properties: {
                              type: {
                                type: "string",
                                const: "tools",
                              },
                              id: {
                                $ref: "#/components/schemas/Id",
                              },
                            },
                          },
                          {
                            type: "null",
                          },
                        ],
                      },
                    },
                  },
                  prompt: {
                    type: "object",
                    required: ["data"],
                    description: "The prompt retrieved; `null` for other items.",
                    properties: {
                      data: {
                        anyOf: [
                          {
                            type: "object",
                            required: ["type", "id"],
                            properties: {
                              type: {
                                type: "string",
                                const: "prompts",
                              },
                              id: {
                                $ref: "#/components/schemas/Id",
                              },
                            },
                          },
                          {
                            type: "null",
                          },
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
          AuditRecordsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                $ref: "#/components/schemas/AuditRecords",
              },
            },
          },
          AuditRecordsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: {
                type: "array",
                items: {
                  $ref: "#/components/schemas/AuditRecords",
                },
              },
              links: {
                $ref: "#/components/schemas/ListLinks",
              },
            },
          },
          AuditRecordExportLine: {
            type: "object",
            description:
              "One line of a JSON export: the record's id, the fields of the audit API and the ids of its virtual server, server and item.",
            required: [
              "id",
              "tenantId",
              "startedAt",
              "finishedAt",
              "principalType",
              "principal",
              "client",
              "method",
              "itemType",
              "exposedName",
              "upstreamName",
              "definitionHash",
              "decision",
              "reason",
              "permission",
              "credentialKind",
              "outcome",
              "errorCode",
              "upstreamError",
              "rounds",
              "inputRequests",
              "durationMs",
              "upstreamDurationMs",
              "requestBytes",
              "responseBytes",
              "virtualServerId",
              "serverId",
              "itemId",
            ],
            additionalProperties: false,
            properties: {
              id: {
                $ref: "#/components/schemas/Id",
              },
              tenantId: {
                type: "string",
                description: "The tenant of the record.",
              },
              startedAt: {
                $ref: "#/components/schemas/Timestamp",
              },
              finishedAt: {
                description: "When the record reached its final state; `null` while the call runs.",
                anyOf: [
                  {
                    $ref: "#/components/schemas/Timestamp",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              principalType: {
                type: "string",
                enum: ["user", "service_account"],
              },
              principal: {
                type: "string",
                description:
                  "A user's pseudonym `psn_…`, never their user id; a service account's id. Who is behind a pseudonym is revealed only through a re-identification with four eyes.",
              },
              client: {
                description:
                  "The MCP client of the call by its label in the tenant, `Client 1`, `Client 2`, … in the order the clients first appeared; `null` for a call without a client. Never the client's id or registered name, which can name a person: the id behind a label is revealed only through a re-identification with four eyes.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              method: {
                type: "string",
                enum: ["tools/call", "prompts/get", "resources/read", "completion/complete"],
              },
              itemType: {
                type: "string",
                enum: ["tool", "prompt", "resource"],
              },
              exposedName: {
                description: "The exposed name (`jira__create_issue`); `null` for resources.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamName: {
                description: "The upstream name of the tool or prompt.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              definitionHash: {
                description: "The pinned definition hash the call was served under.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              decision: {
                type: "string",
                enum: ["allowed", "denied", "observed"],
                description:
                  "`observed`: admitted only because the server is in observe mode (a would-be denial).",
              },
              reason: {
                type: "string",
                enum: [
                  "granted",
                  "permission_missing",
                  "awaiting_approval",
                  "stopped",
                  "server_unchecked",
                  "connection_missing",
                  "invalid_request",
                  "input_refused",
                ],
              },
              permission: {
                description: "The per-object permission evaluated, e.g. `mcp_gateway/tool#call`.",
                anyOf: [
                  {
                    type: "string",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              credentialKind: {
                anyOf: [
                  {
                    type: "string",
                    enum: ["personal", "shared", "none"],
                  },
                  {
                    type: "null",
                  },
                ],
              },
              outcome: {
                description: "How the call ended; `null` while it runs.",
                anyOf: [
                  {
                    type: "string",
                    enum: ["succeeded", "failed", "denied", "timed_out", "cancelled", "abandoned", "unknown"],
                  },
                  {
                    type: "null",
                  },
                ],
              },
              errorCode: {
                description: "The JSON-RPC code the client got.",
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamError: {
                type: "boolean",
              },
              rounds: {
                type: "integer",
              },
              inputRequests: {
                type: "array",
                description: "The input requests of the call, never their fields.",
                items: {
                  type: "object",
                  required: ["type", "mode", "disposition"],
                  additionalProperties: false,
                  properties: {
                    type: {
                      type: "string",
                      enum: ["elicitation", "sampling", "other"],
                    },
                    mode: {
                      type: ["string", "null"],
                    },
                    disposition: {
                      type: "string",
                      enum: ["accepted", "declined", "cancelled", "refused"],
                    },
                  },
                },
              },
              durationMs: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              upstreamDurationMs: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              requestBytes: {
                type: "integer",
              },
              responseBytes: {
                anyOf: [
                  {
                    type: "integer",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              virtualServerId: {
                $ref: "#/components/schemas/Id",
              },
              serverId: {
                anyOf: [
                  {
                    $ref: "#/components/schemas/Id",
                  },
                  {
                    type: "null",
                  },
                ],
              },
              itemId: {
                anyOf: [
                  {
                    $ref: "#/components/schemas/Id",
                  },
                  {
                    type: "null",
                  },
                ],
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
