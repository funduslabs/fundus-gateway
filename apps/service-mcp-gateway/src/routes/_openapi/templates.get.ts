import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components of the catalog templates and the recommended
// permissions (see `components.get.ts`); zod twins in
// `src/modules/templates/schemas/` and, for the recommended permissions of
// a server, `src/modules/servers/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the catalog templates; always 404",
    $global: {
      components: {
        schemas: {
          LocalizedText: {
            type: "object",
            description: "A text of the catalog in English and German.",
            required: ["en", "de"],
            additionalProperties: false,
            properties: { en: { type: "string" }, de: { type: "string" } },
          },
          TemplatesAttributes: {
            type: "object",
            required: [
              "version",
              "vendor",
              "name",
              "description",
              "checkedAt",
              "transport",
              "url",
              "credentialMode",
              "oauth",
              "suggestedPrefix",
              "recommendedPermissions",
              "toolDescriptions",
            ],
            properties: {
              version: {
                type: "integer",
                minimum: 1,
                maximum: 2147483647,
                description:
                  "Raised with every change of the template; a server stores the version it was registered from.",
              },
              vendor: { type: "string" },
              name: {
                type: "string",
                description: "The name a server registered from the template gets by default.",
              },
              description: { $ref: "#/components/schemas/LocalizedText" },
              checkedAt: {
                type: "string",
                format: "date",
                description: "When the vendor data was last checked.",
              },
              transport: { type: "string", enum: ["streamable_http"] },
              url: {
                type: "object",
                required: ["pattern", "variables"],
                properties: {
                  pattern: {
                    type: "string",
                    description:
                      "The MCP endpoint with `{name}` placeholders for the tenant-specific parts, only in the host and port, e.g. `https://{site}.example.com/mcp`.",
                  },
                  variables: {
                    type: "array",
                    description:
                      "What a registration from the template gives: the placeholders of `pattern` and of a fixed OAuth issuer.",
                    items: {
                      type: "object",
                      required: ["name", "label", "pattern", "example"],
                      properties: {
                        name: { type: "string" },
                        label: { $ref: "#/components/schemas/LocalizedText" },
                        pattern: {
                          type: "string",
                          description:
                            "A regular expression the whole value must match; values hold only letters, digits, `.` and `-` besides.",
                        },
                        example: { type: "string" },
                      },
                    },
                  },
                },
              },
              credentialMode: {
                type: "string",
                enum: ["none", "secret_reference", "dynamic_secret", "stored_secret", "oauth_per_person"],
              },
              oauth: {
                type: ["object", "null"],
                description: "The OAuth setup; set exactly when the credential mode is `oauth_per_person`.",
                required: ["authorizationServer", "clientRegistration", "scopes"],
                properties: {
                  authorizationServer: {
                    type: "object",
                    required: ["discovery"],
                    properties: {
                      discovery: { type: "string", enum: ["protected_resource_metadata", "issuer"] },
                      issuer: {
                        type: "string",
                        description:
                          "With `issuer`: the authorization server, with placeholders of `url.variables`, e.g. a directory's tenant ID; a registration stores it filled as the server's OAuth issuer.",
                      },
                    },
                  },
                  clientRegistration: {
                    type: "string",
                    enum: ["dynamic", "client_id_metadata_document", "pre_registered"],
                  },
                  scopes: { type: "array", items: { type: "string" } },
                },
              },
              suggestedPrefix: { type: "string", pattern: "^[a-z][a-z0-9-]{0,19}$" },
              recommendedPermissions: {
                type: "array",
                items: {
                  type: "object",
                  required: ["id", "audience", "tools", "description"],
                  properties: {
                    id: { type: "string" },
                    audience: {
                      type: "string",
                      enum: ["everyone", "selected_teams"],
                      description:
                        "For whom the tools are meant; the administrator picks the users and teams.",
                    },
                    tools: { type: "array", items: { type: "string" }, description: "Upstream tool names." },
                    description: { $ref: "#/components/schemas/LocalizedText" },
                  },
                },
              },
              toolDescriptions: {
                type: "object",
                maxProperties: 500,
                additionalProperties: { $ref: "#/components/schemas/LocalizedText" },
                description:
                  "The catalog descriptions of the server's tools in English and German, by upstream tool name; the catalog shows them to business users. Empty when the template has none.",
              },
            },
          },
          Templates: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "templates" },
              id: { type: "string", description: "Stable kebab-case id of the template." },
              attributes: { $ref: "#/components/schemas/TemplatesAttributes" },
            },
          },
          TemplatesDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Templates" } },
          },
          TemplatesListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Templates" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          RecommendedPermissions: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "recommended-permissions" },
              id: { type: "string", description: "`<serverId>.<recommendation>`: unique across servers." },
              attributes: {
                type: "object",
                required: [
                  "recommendation",
                  "templateId",
                  "templateVersion",
                  "audience",
                  "description",
                  "tools",
                  "missingTools",
                ],
                properties: {
                  recommendation: {
                    type: "string",
                    description:
                      "The recommendation's id in the template, as `applyRecommendedPermissions` names it.",
                  },
                  templateId: { type: "string" },
                  templateVersion: { type: "integer", minimum: 1 },
                  audience: { type: "string", enum: ["everyone", "selected_teams"] },
                  description: { $ref: "#/components/schemas/LocalizedText" },
                  tools: {
                    type: "array",
                    description: "The server's tools the recommendation names.",
                    items: {
                      type: "object",
                      required: ["id", "name", "exposedName"],
                      properties: {
                        id: { $ref: "#/components/schemas/Id" },
                        name: { type: "string" },
                        exposedName: { type: "string" },
                      },
                    },
                  },
                  missingTools: {
                    type: "array",
                    items: { type: "string" },
                    description:
                      "Tool names of the recommendation the server does not list; nothing is granted for them.",
                  },
                },
              },
            },
          },
          RecommendedPermissionsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/RecommendedPermissions" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          Grantee: {
            type: "object",
            description: "A user, or a team with or without the members of its subteams.",
            required: ["type", "id"],
            properties: {
              type: { type: "string", enum: ["user", "team"] },
              id: { type: "string", pattern: "^(usr|tea)_[0-9a-hjkmnp-tv-z]{26}$" },
              includeSubteams: {
                type: "boolean",
                description:
                  "Teams only: the grant reaches the members of its subteams too; `false` when left out.",
              },
            },
          },
          RecommendedPermissionApplicationsDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes"],
                properties: {
                  type: { type: "string", const: "recommended-permission-applications" },
                  attributes: {
                    type: "object",
                    required: ["grants"],
                    additionalProperties: false,
                    properties: {
                      grants: {
                        type: "array",
                        minItems: 1,
                        maxItems: 50,
                        description:
                          "The accepted recommendations, each at most once, with whom to grant them.",
                        items: {
                          type: "object",
                          required: ["recommendation", "grantees"],
                          additionalProperties: false,
                          properties: {
                            recommendation: { type: "string" },
                            grantees: {
                              type: "array",
                              minItems: 1,
                              maxItems: 50,
                              items: { $ref: "#/components/schemas/Grantee" },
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
