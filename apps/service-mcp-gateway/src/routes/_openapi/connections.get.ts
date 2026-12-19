import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../services/answerNotFound.ts";

// The OpenAPI components of people's connections to target systems (see
// `components.get.ts`); zod twins in `src/modules/connections/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of connections; always 404",
    $global: {
      components: {
        schemas: {
          ConnectionsAttributes: {
            type: "object",
            required: ["serverName", "status", "connectedAt", "lastUsedAt", "scopes"],
            properties: {
              serverName: {
                type: "string",
                description: "The name of the server whose target system it reaches.",
              },
              status: {
                type: "string",
                enum: ["active", "broken"],
                description:
                  "`active`: calls use it. `broken`: the person has to connect again, since the server's URL or its target (authorization server, client) changed, or the access token expired and the target issued no refresh token. A revoked connection is deleted, so it is not listed.",
              },
              connectedAt: {
                $ref: "#/components/schemas/Timestamp",
                description: "When the person connected; connecting again starts anew.",
              },
              lastUsedAt: {
                oneOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
                description:
                  "When the gateway last sent its access token to the target, for a call or a definition check, to the minute; `null` before the first use.",
              },
              scopes: {
                oneOf: [{ type: "array", items: { type: "string" } }, { type: "null" }],
                description: "The scopes the target granted; `null` when it did not say.",
              },
            },
          },
          Connections: {
            type: "object",
            description:
              "A person's connection to the target system of an `oauth_per_person` server: the gateway holds their tokens encrypted and sends the access token on their calls. Never contains a token.",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "connections" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ConnectionsAttributes" },
              relationships: {
                type: "object",
                required: ["server"],
                properties: {
                  server: {
                    type: "object",
                    required: ["data"],
                    description: "The server whose target system it reaches.",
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
                },
              },
            },
          },
          ConnectionsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Connections" } },
          },
          ConnectionsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Connections" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          ConnectionAuthorizationsAttributes: {
            type: "object",
            required: ["serverId", "authorizationUrl", "expiresAt"],
            properties: {
              serverId: { $ref: "#/components/schemas/Id", description: "The `oauth_per_person` server." },
              authorizationUrl: {
                type: "string",
                format: "uri",
                description:
                  "Where the person authorizes at the target system: the authorization endpoint with PKCE, the resource indicator and a `state` bound to the person and the server. Open it in the person's browser.",
              },
              expiresAt: {
                $ref: "#/components/schemas/Timestamp",
                description: "Until when the authorization can be completed; start a new one after.",
              },
            },
          },
          ConnectionAuthorizations: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "connection-authorizations" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ConnectionAuthorizationsAttributes" },
            },
          },
          ConnectionAuthorizationsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/ConnectionAuthorizations" } },
          },
          ConnectionAuthorizationsCreateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes"],
                properties: {
                  type: { type: "string", const: "connection-authorizations" },
                  attributes: {
                    type: "object",
                    required: ["serverId"],
                    additionalProperties: false,
                    properties: {
                      serverId: {
                        $ref: "#/components/schemas/Id",
                        description:
                          "The `oauth_per_person` server whose target system the person connects to.",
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
