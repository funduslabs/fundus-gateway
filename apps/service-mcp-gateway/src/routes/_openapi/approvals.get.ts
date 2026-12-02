import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `approvals` use
// (see `components.get.ts`); zod twins in `src/modules/approvals/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module approvals; always 404",
    $global: {
      components: {
        schemas: {
          ApprovalActor: {
            type: "object",
            description:
              "A principal of the platform that asked for an approval, decided or withdrew it, or the gateway itself (`system`), which asks for the approval of a definition its check found.",
            required: ["type", "id"],
            properties: {
              type: { type: "string", enum: ["user", "service_account", "system"] },
              id: {
                type: "string",
                description:
                  "A user id (`usr_…`), a service account id (`sac_…`) or `fundus-mcp-gateway` for the gateway.",
              },
            },
          },
          ApprovalTool: {
            type: "object",
            description: "A tool an approval covers.",
            required: ["id", "name", "exposedName"],
            properties: {
              id: { $ref: "#/components/schemas/Id" },
              name: { type: "string" },
              exposedName: { type: "string" },
            },
          },
          ApprovalDefinition: {
            type: "object",
            description: "A tool definition as the server listed it, with its pinned hash (ADR 0013 §1).",
            required: ["definition", "definitionHash"],
            properties: {
              definition: { type: "object", description: "Every member as the server listed it." },
              definitionHash: {
                type: "string",
                pattern: "^[0-9a-f]{64}$",
                description: "SHA-256 of the canonical JSON (RFC 8785) of the definition.",
              },
            },
          },
          ApprovalsAttributes: {
            type: "object",
            required: [
              "subjectType",
              "status",
              "requester",
              "reason",
              "policy",
              "snapshot",
              "warnings",
              "decisions",
              "createdAt",
              "closedAt",
              "closedBy",
              "withdrawalReason",
            ],
            properties: {
              subjectType: {
                type: "string",
                enum: ["servers", "tools"],
                description:
                  "The type of the resource to approve; `relationships.subject` names it. `servers`: a server with the tools its discovery listed. `tools`: one tool whose definition was added or changed after its server was approved (ADR 0013 §3).",
              },
              status: {
                type: "string",
                enum: ["pending", "approved", "rejected", "withdrawn", "expired"],
                description:
                  "`pending` until an approver decides; `withdrawn` when what it asked to approve changed (a new URL, a newer tool definition) or was removed. Only a `pending` request can be decided.",
              },
              requester: { $ref: "#/components/schemas/ApprovalActor" },
              reason: { type: "string", description: "Why the approval was asked for." },
              policy: {
                type: "object",
                description:
                  "The rules the request follows, fixed when it was opened. Servers: one approval, the requester may approve, a rejection needs a reason.",
                required: ["requiredApprovals", "separation", "decisionReason"],
                properties: {
                  requiredApprovals: { type: "integer", minimum: 1 },
                  separation: { type: "string", enum: ["four_eyes", "none"] },
                  decisionReason: { type: "string", enum: ["always", "rejection", "optional"] },
                },
              },
              snapshot: {
                description: "What is approved, as it was when the request was opened.",
                anyOf: [
                  {
                    type: "object",
                    description:
                      "A server's request: its URL and credential mode and the tools its discovery listed, each with its full definition and hash. Approving pins exactly these definitions; a tool whose listed definition differs by then stays unapproved.",
                    required: ["url", "credentialMode", "tools"],
                    properties: {
                      url: { type: "string" },
                      credentialMode: { type: "string" },
                      tools: {
                        type: "array",
                        items: {
                          type: "object",
                          required: ["id", "name", "exposedName", "definition", "definitionHash"],
                          properties: {
                            id: { $ref: "#/components/schemas/Id" },
                            name: { type: "string" },
                            exposedName: { type: "string" },
                            definition: {
                              type: ["object", "null"],
                              description:
                                "Every member as the server listed it; `null` in requests opened before pinning (ADR 0013 §6), which pin nothing.",
                            },
                            definitionHash: { type: "string", pattern: "^[0-9a-f]{64}$" },
                          },
                        },
                      },
                    },
                  },
                  {
                    type: "object",
                    description:
                      "A tool's request (ADR 0013 §3), the diff of its definition: the pinned definition it replaces (`null` for a new tool), the new one, and the top-level members that differ. Approving pins `current`.",
                    required: ["serverId", "tool", "change", "previous", "current", "changedFields"],
                    properties: {
                      serverId: { $ref: "#/components/schemas/Id" },
                      tool: { $ref: "#/components/schemas/ApprovalTool" },
                      change: { type: "string", enum: ["added", "changed"] },
                      previous: {
                        anyOf: [{ $ref: "#/components/schemas/ApprovalDefinition" }, { type: "null" }],
                      },
                      current: { $ref: "#/components/schemas/ApprovalDefinition" },
                      changedFields: {
                        type: "array",
                        items: { type: "string" },
                        description: "Names of the top-level members of the definition whose value differs.",
                      },
                    },
                  },
                ],
              },
              warnings: {
                type: "array",
                items: { type: "string", enum: ["shared_credential"] },
                description:
                  "What the approver should look at twice. `shared_credential`: the server reaches its target system with one credential for every user, so all users see what that account sees.",
              },
              decisions: {
                type: "array",
                description: "Every decision, oldest first.",
                items: {
                  type: "object",
                  required: ["approver", "outcome", "reason", "decidedAt", "byRequester"],
                  properties: {
                    approver: { $ref: "#/components/schemas/ApprovalActor" },
                    outcome: { type: "string", enum: ["approved", "rejected"] },
                    reason: { type: ["string", "null"] },
                    decidedAt: { $ref: "#/components/schemas/Timestamp" },
                    byRequester: {
                      type: "boolean",
                      description: "The approver is the requester, which the servers' policy allows.",
                    },
                  },
                },
              },
              createdAt: { $ref: "#/components/schemas/Timestamp" },
              closedAt: { anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }] },
              closedBy: { anyOf: [{ $ref: "#/components/schemas/ApprovalActor" }, { type: "null" }] },
              withdrawalReason: { type: ["string", "null"] },
            },
          },
          Approvals: {
            type: "object",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "approvals" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ApprovalsAttributes" },
              relationships: {
                type: "object",
                required: ["subject"],
                properties: {
                  subject: {
                    type: "object",
                    required: ["data"],
                    properties: {
                      data: {
                        type: "object",
                        required: ["type", "id"],
                        properties: {
                          type: { type: "string", enum: ["servers", "tools"] },
                          id: { $ref: "#/components/schemas/Id" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          ApprovalsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Approvals" } },
          },
          ApprovalsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Approvals" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          ApproveApprovalDocument: {
            type: "object",
            description: "Optional: the body may be left out.",
            required: ["meta"],
            additionalProperties: false,
            properties: {
              meta: {
                type: "object",
                additionalProperties: false,
                properties: { reason: { type: "string", minLength: 1, maxLength: 1000 } },
              },
            },
          },
          RejectApprovalDocument: {
            type: "object",
            required: ["meta"],
            additionalProperties: false,
            properties: {
              meta: {
                type: "object",
                required: ["reason"],
                additionalProperties: false,
                properties: { reason: { type: "string", minLength: 1, maxLength: 1000 } },
              },
            },
          },
        },
        responses: {
          ApprovalConflict: {
            description:
              "The request can no longer be decided (`code`: `approval_closed`, `approval_expired`, `approval_already_decided`), or its server is no longer waiting for it (`server_status_transition_forbidden`).",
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
