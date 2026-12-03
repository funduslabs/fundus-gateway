import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components of people's connections to target systems (see
// `components.get.ts`); zod twins in `src/modules/connections/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of connections; always 404",
    $global: {
      components: {
        schemas: {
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
