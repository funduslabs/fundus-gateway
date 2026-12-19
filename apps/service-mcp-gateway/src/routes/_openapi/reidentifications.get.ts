import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../services/answerNotFound.ts";

// The OpenAPI components only the operations of the module `reidentifications` use
// (see `components.get.ts`); zod twins in `src/modules/reidentifications/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module reidentifications; always 404",
    $global: {
      components: {
        schemas: {
          ReidentificationActor: {
            type: "object",
            description: "A user who asked or decided; re-identification is for people only.",
            required: ["type", "id"],
            properties: {
              type: { type: "string", const: "user" },
              id: { type: "string", description: "A user id." },
            },
          },
          AuditRecordIdentifier: {
            type: "object",
            required: ["type", "id"],
            properties: {
              type: { type: "string", const: "audit-records" },
              id: { $ref: "#/components/schemas/Id" },
            },
          },
          ReidentificationsAttributes: {
            type: "object",
            required: [
              "status",
              "closeReason",
              "pseudonym",
              "reason",
              "requester",
              "decision",
              "createdAt",
              "approvedAt",
              "revealedAt",
              "closedAt",
              "expiresAt",
            ],
            properties: {
              status: {
                type: "string",
                enum: ["requested", "approved", "rejected", "revealed", "closed"],
                description:
                  "`requested` until a second person decides; `approved` until the requester reveals the identity (`revealed`) or the window passes; `rejected`; `closed` without a reveal (`closeReason`).",
              },
              closeReason: {
                type: ["string", "null"],
                enum: ["expired", "not_revealed", "subject_erased", "restored", null],
                description:
                  "Why it was closed: nobody decided within 7 days (`expired`), the requester did not reveal within the window (`not_revealed`), the person was deleted (`subject_erased`), or a database restore (`restored`).",
              },
              pseudonym: {
                type: "string",
                description: "The pseudonym `psn_…` of the cited records, which the request asks to resolve.",
              },
              reason: { type: "string", description: "Why the requester asks." },
              requester: { $ref: "#/components/schemas/ReidentificationActor" },
              decision: {
                description: "The second person's decision with their comment; `null` while requested.",
                anyOf: [
                  {
                    type: "object",
                    required: ["approver", "outcome", "comment", "decidedAt"],
                    properties: {
                      approver: { $ref: "#/components/schemas/ReidentificationActor" },
                      outcome: { type: "string", enum: ["approved", "rejected"] },
                      comment: { type: ["string", "null"] },
                      decidedAt: { $ref: "#/components/schemas/Timestamp" },
                    },
                  },
                  { type: "null" },
                ],
              },
              createdAt: { $ref: "#/components/schemas/Timestamp" },
              approvedAt: { anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }] },
              revealedAt: { anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }] },
              closedAt: { anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }] },
              expiresAt: {
                description:
                  "While open: when it is closed unless decided (requested) or revealed (approved); `null` once final.",
                anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
              },
            },
          },
          Reidentifications: {
            type: "object",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "reidentifications" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ReidentificationsAttributes" },
              relationships: {
                type: "object",
                required: ["auditRecords"],
                properties: {
                  auditRecords: {
                    type: "object",
                    description: "The audit records the request cites.",
                    required: ["data"],
                    properties: {
                      data: { type: "array", items: { $ref: "#/components/schemas/AuditRecordIdentifier" } },
                    },
                  },
                },
              },
            },
          },
          ReidentificationsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Reidentifications" } },
          },
          ReidentificationsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Reidentifications" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          ReidentificationsCreateDocument: {
            type: "object",
            required: ["data"],
            additionalProperties: false,
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes", "relationships"],
                additionalProperties: false,
                properties: {
                  type: { type: "string", const: "reidentifications" },
                  attributes: {
                    type: "object",
                    required: ["reason"],
                    additionalProperties: false,
                    properties: { reason: { type: "string", minLength: 20, maxLength: 2000 } },
                  },
                  relationships: {
                    type: "object",
                    required: ["auditRecords"],
                    additionalProperties: false,
                    properties: {
                      auditRecords: {
                        type: "object",
                        required: ["data"],
                        additionalProperties: false,
                        properties: {
                          data: {
                            type: "array",
                            minItems: 1,
                            maxItems: 100,
                            uniqueItems: true,
                            items: { $ref: "#/components/schemas/AuditRecordIdentifier" },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          ReidentificationDecisionDocument: {
            type: "object",
            required: ["meta"],
            additionalProperties: false,
            properties: {
              meta: {
                type: "object",
                required: ["reason"],
                additionalProperties: false,
                properties: {
                  reason: {
                    type: "string",
                    minLength: 1,
                    maxLength: 1000,
                    description: "The approver's comment; required for both decisions.",
                  },
                },
              },
            },
          },
          RevealedReidentificationDocument: {
            type: "object",
            required: ["data", "meta"],
            properties: {
              data: { $ref: "#/components/schemas/Reidentifications" },
              meta: {
                type: "object",
                required: ["identity"],
                properties: {
                  identity: {
                    type: "object",
                    description: "Who is behind the pseudonym; shown once, to the requester only.",
                    required: ["userId", "displayName", "clients"],
                    properties: {
                      userId: { type: "string" },
                      displayName: { type: ["string", "null"] },
                      clients: {
                        type: "array",
                        description:
                          "The client of each cited record: the label the audit log shows and the client behind it; `null` where the record has none.",
                        items: {
                          type: "object",
                          required: ["auditRecordId", "client", "clientId", "clientName"],
                          properties: {
                            auditRecordId: { $ref: "#/components/schemas/Id" },
                            client: {
                              type: ["string", "null"],
                              description: "The label the audit log names the client by, such as `Client 2`.",
                            },
                            clientId: { type: ["string", "null"] },
                            clientName: { type: ["string", "null"] },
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
          ReidentificationDecisionConflict: {
            description:
              "The re-identification can no longer be decided (`code`: `approval_closed`, `approval_expired`), the caller requested it (`approver_is_requester`: four eyes), the person was deleted, which closes it (`subject_erased`), or it was requested before a recorded database restore, which closes it (`reidentification_restored`).",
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
