import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `overview` use
// (see `components.get.ts`); zod twins in `src/modules/overview/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module overview; always 404",
    $global: {
      components: {
        schemas: {
          OverviewCount: {
            type: "integer",
            minimum: 0,
          },
          OverviewPeople: {
            type: "integer",
            minimum: 0,
            description: "Distinct callers, counted by pseudonym or service account; never named.",
          },
          OverviewObserved: {
            type: "integer",
            minimum: 0,
            description: "Calls observe mode let through that enforcement would have denied (ADR 0026).",
          },
          DenialsOverviewsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                description:
                  "The denied calls of the time range (ADR 0031 §2). The id is the tenant's; the aggregate has no pages.",
                required: ["type", "id", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "denials-overviews" },
                  id: { type: "string" },
                  attributes: {
                    type: "object",
                    required: [
                      "from",
                      "to",
                      "calls",
                      "people",
                      "tools",
                      "servers",
                      "byReason",
                      "byServer",
                      "byTool",
                      "truncated",
                    ],
                    additionalProperties: false,
                    properties: {
                      from: { $ref: "#/components/schemas/Timestamp" },
                      to: { $ref: "#/components/schemas/Timestamp" },
                      calls: { $ref: "#/components/schemas/OverviewCount" },
                      people: { $ref: "#/components/schemas/OverviewPeople" },
                      tools: { $ref: "#/components/schemas/OverviewCount" },
                      servers: { $ref: "#/components/schemas/OverviewCount" },
                      byReason: {
                        type: "array",
                        description: "Per reason of ADR 0003 §1, most calls first.",
                        items: {
                          type: "object",
                          required: ["reason", "calls", "people"],
                          additionalProperties: false,
                          properties: {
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
                            calls: { $ref: "#/components/schemas/OverviewCount" },
                            people: { $ref: "#/components/schemas/OverviewPeople" },
                          },
                        },
                      },
                      byServer: {
                        type: "array",
                        description: "The ten servers with the most denied calls, most first.",
                        items: {
                          type: "object",
                          required: ["serverId", "serverName", "calls", "people"],
                          additionalProperties: false,
                          properties: {
                            serverId: { type: "string" },
                            serverName: {
                              type: ["string", "null"],
                              description:
                                "Shown to callers who may read servers; `null` otherwise or once removed.",
                            },
                            calls: { $ref: "#/components/schemas/OverviewCount" },
                            people: { $ref: "#/components/schemas/OverviewPeople" },
                          },
                        },
                      },
                      byTool: {
                        type: "array",
                        description: "The ten tools with the most denied calls, most first.",
                        items: {
                          type: "object",
                          required: ["toolId", "toolName", "serverId", "serverName", "calls", "people"],
                          additionalProperties: false,
                          properties: {
                            toolId: { type: "string" },
                            toolName: {
                              type: ["string", "null"],
                              description:
                                "The tool's name at its server, shown to callers who may read servers; `null` otherwise or once removed.",
                            },
                            serverId: { type: "string" },
                            serverName: { type: ["string", "null"] },
                            calls: { $ref: "#/components/schemas/OverviewCount" },
                            people: { $ref: "#/components/schemas/OverviewPeople" },
                          },
                        },
                      },
                      truncated: {
                        type: "object",
                        description: "Whether more servers or tools than those listed had denied calls.",
                        required: ["servers", "tools"],
                        additionalProperties: false,
                        properties: { servers: { type: "boolean" }, tools: { type: "boolean" } },
                      },
                    },
                  },
                },
              },
            },
          },
          UsageOverviewsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                description:
                  "The calls of the time range per server and virtual server (ADR 0031 §3). The id is the tenant's; the aggregate has no pages.",
                required: ["type", "id", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "usage-overviews" },
                  id: { type: "string" },
                  attributes: {
                    type: "object",
                    required: [
                      "from",
                      "to",
                      "calls",
                      "people",
                      "denied",
                      "observed",
                      "servers",
                      "virtualServers",
                      "byServer",
                      "byVirtualServer",
                      "truncated",
                    ],
                    additionalProperties: false,
                    properties: {
                      from: { $ref: "#/components/schemas/Timestamp" },
                      to: { $ref: "#/components/schemas/Timestamp" },
                      calls: { $ref: "#/components/schemas/OverviewCount" },
                      people: { $ref: "#/components/schemas/OverviewPeople" },
                      denied: { $ref: "#/components/schemas/OverviewCount" },
                      observed: { $ref: "#/components/schemas/OverviewObserved" },
                      servers: { $ref: "#/components/schemas/OverviewCount" },
                      virtualServers: { $ref: "#/components/schemas/OverviewCount" },
                      byServer: {
                        type: "array",
                        description: "The ten servers with the most calls, most first.",
                        items: {
                          type: "object",
                          required: ["serverId", "serverName", "calls", "people", "denied", "observed"],
                          additionalProperties: false,
                          properties: {
                            serverId: { type: "string" },
                            serverName: {
                              type: ["string", "null"],
                              description:
                                "Shown to callers who may read servers; `null` otherwise or once removed.",
                            },
                            calls: { $ref: "#/components/schemas/OverviewCount" },
                            people: { $ref: "#/components/schemas/OverviewPeople" },
                            denied: { $ref: "#/components/schemas/OverviewCount" },
                            observed: { $ref: "#/components/schemas/OverviewObserved" },
                          },
                        },
                      },
                      byVirtualServer: {
                        type: "array",
                        description: "The ten virtual servers with the most calls, most first.",
                        items: {
                          type: "object",
                          required: [
                            "virtualServerId",
                            "virtualServerName",
                            "calls",
                            "people",
                            "denied",
                            "observed",
                          ],
                          additionalProperties: false,
                          properties: {
                            virtualServerId: { type: "string" },
                            virtualServerName: {
                              type: ["string", "null"],
                              description:
                                "Shown to holders of `mcp_gateway.manage_servers`; `null` otherwise or once deleted.",
                            },
                            calls: { $ref: "#/components/schemas/OverviewCount" },
                            people: { $ref: "#/components/schemas/OverviewPeople" },
                            denied: { $ref: "#/components/schemas/OverviewCount" },
                            observed: { $ref: "#/components/schemas/OverviewObserved" },
                          },
                        },
                      },
                      truncated: {
                        type: "object",
                        description: "Whether more servers or virtual servers than those listed had calls.",
                        required: ["servers", "virtualServers"],
                        additionalProperties: false,
                        properties: { servers: { type: "boolean" }, virtualServers: { type: "boolean" } },
                      },
                    },
                  },
                },
              },
            },
          },
          PendingOverview: {
            type: "object",
            required: ["count", "oldestCreatedAt"],
            additionalProperties: false,
            properties: {
              count: { $ref: "#/components/schemas/OverviewCount" },
              oldestCreatedAt: {
                type: ["string", "null"],
                format: "date-time",
                description: "When the oldest open request was created; `null` without one.",
              },
            },
          },
          PendingOverviewsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                description: "What waits for the caller's decision (ADR 0031 §4). The id is the tenant's.",
                required: ["type", "id", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "pending-overviews" },
                  id: { type: "string" },
                  attributes: {
                    type: "object",
                    required: ["approvals", "reidentifications"],
                    additionalProperties: false,
                    properties: {
                      approvals: {
                        type: ["object", "null"],
                        description:
                          "Open approval requests of servers and of tools; `null` without `mcp_gateway.approve_servers`.",
                        required: ["servers", "tools"],
                        additionalProperties: false,
                        properties: {
                          servers: { $ref: "#/components/schemas/PendingOverview" },
                          tools: { $ref: "#/components/schemas/PendingOverview" },
                        },
                      },
                      reidentifications: {
                        description:
                          "Re-identifications other people requested; `null` unless the caller is a person with `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`.",
                        oneOf: [{ $ref: "#/components/schemas/PendingOverview" }, { type: "null" }],
                      },
                    },
                  },
                },
              },
            },
          },
          StoppedOverviewsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                description: "What is stopped now (ADR 0031 §5). The id is the tenant's.",
                required: ["type", "id", "attributes"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "stopped-overviews" },
                  id: { type: "string" },
                  attributes: {
                    type: "object",
                    required: ["killSwitches", "blockedServers"],
                    additionalProperties: false,
                    properties: {
                      killSwitches: {
                        type: ["object", "null"],
                        description:
                          "The kill switches in effect; `null` without `mcp_gateway.use_kill_switch`.",
                        required: ["servers", "tools", "persons", "latest"],
                        additionalProperties: false,
                        properties: {
                          servers: { $ref: "#/components/schemas/OverviewCount" },
                          tools: { $ref: "#/components/schemas/OverviewCount" },
                          persons: { $ref: "#/components/schemas/OverviewCount" },
                          latest: {
                            type: "array",
                            description: "The ten newest kill switches of a server or a tool.",
                            items: {
                              type: "object",
                              required: [
                                "killSwitchId",
                                "scope",
                                "status",
                                "serverId",
                                "serverName",
                                "toolId",
                                "toolName",
                                "triggeredAt",
                              ],
                              additionalProperties: false,
                              properties: {
                                killSwitchId: { type: "string" },
                                scope: { type: "string", enum: ["server", "tool"] },
                                status: { type: "string", enum: ["active", "releasing"] },
                                serverId: { type: "string" },
                                serverName: { type: ["string", "null"] },
                                toolId: { type: ["string", "null"] },
                                toolName: { type: ["string", "null"] },
                                triggeredAt: { $ref: "#/components/schemas/Timestamp" },
                              },
                            },
                          },
                        },
                      },
                      blockedServers: {
                        type: ["object", "null"],
                        description:
                          "The blocked servers; `null` without `manage_servers`, `approve_servers` or `use_kill_switch`.",
                        required: ["count", "latest"],
                        additionalProperties: false,
                        properties: {
                          count: { $ref: "#/components/schemas/OverviewCount" },
                          latest: {
                            type: "array",
                            description: "The ten most recently changed blocked servers.",
                            items: {
                              type: "object",
                              required: ["serverId", "serverName"],
                              additionalProperties: false,
                              properties: { serverId: { type: "string" }, serverName: { type: "string" } },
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
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
