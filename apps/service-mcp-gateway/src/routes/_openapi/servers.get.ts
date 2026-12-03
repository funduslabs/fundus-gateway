import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The OpenAPI components only the operations of the module `servers` use
// (see `components.get.ts`); zod twins in `src/modules/servers/schemas/`.
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the OpenAPI components of the module servers; always 404",
    $global: {
      components: {
        schemas: {
          ServerOwner: {
            type: "object",
            description: "The user or team of the platform responsible for the server.",
            required: ["type", "id"],
            properties: {
              type: { type: "string", enum: ["user", "team"] },
              id: {
                type: "string",
                description: "A user id (`usr_…`) for `user`, a team id (`tea_…`) for `team`.",
                pattern: "^(usr|tea)_[0-9a-hjkmnp-tv-z]{26}$",
              },
            },
          },
          ServersAttributes: {
            type: "object",
            required: [
              "name",
              "description",
              "url",
              "prefix",
              "owner",
              "credentialMode",
              "status",
              "observed",
              "discoveryNextStep",
              "discoveredAt",
              "statusReason",
              "template",
              "createdAt",
              "updatedAt",
            ],
            properties: {
              name: { type: "string", minLength: 1, maxLength: 100 },
              description: { type: "string", maxLength: 1000 },
              url: {
                type: "string",
                format: "uri",
                maxLength: 2048,
                description:
                  "The MCP endpoint (MCP 2026-07-28 over Streamable HTTP). `https`; `http` only when the operator allows it. No user info, query or fragment: credentials are configured separately, never part of the URL. Changing it is a new definition: the server is discovered and approved again.",
              },
              prefix: {
                type: "string",
                pattern: "^[a-z][a-z0-9-]{0,19}$",
                description:
                  "Prefix of the names clients see (`<prefix>__<tool>`), unique in the tenant and immutable (ADR 0002 §3.2).",
              },
              owner: { $ref: "#/components/schemas/ServerOwner" },
              credentialMode: {
                type: "string",
                enum: ["none", "secret_reference", "dynamic_secret", "oauth_per_person"],
                description:
                  "How the target system is reached: no credential, a secret reference to a vault, a dynamic secret, or OAuth per person. Set at registration and immutable; the secret reference of `secret_reference` and `dynamic_secret` is configured with `updateServerCredentials`.",
              },
              status: {
                type: "string",
                enum: ["discovery_pending", "pending_approval", "approved", "rejected", "blocked"],
                description:
                  "`discovery_pending` while the server wants a credential to list its tools that the gateway does not have yet (`discoveryNextStep` says which); `pending_approval` once its tools are discovered, until an approver decides its approval request; then `approved` or `rejected`. An approver blocks an approved server (`blocked`) and unblocks it again with `updateServer`. A new URL sets any server back to `pending_approval` (or `discovery_pending`). Only an `approved` server is available.",
              },
              observed: {
                type: "boolean",
                description:
                  "Observe mode (ADR 0001 §7, ADR 0026): tool calls of the server are evaluated and recorded, not enforced. A call without `mcp_gateway/tool#call` goes through and is recorded as `observed` (`mcp_gateway.tool_called` with `wouldHaveBeenDenied`), and `tools/list` shows every approved tool. Approval and every kill switch stay enforced; prompts and resources are always enforced. Switched with `updateServer` on its own; `false` for a new server.",
              },
              discoveryNextStep: {
                type: ["string", "null"],
                enum: ["connect_account", "configure_credentials", null],
                readOnly: true,
                description:
                  "What lets a pending discovery run: the registering person connects their account (`oauth_per_person`), or an administrator configures the server's credential. `null` unless the status is `discovery_pending`.",
              },
              discoveredAt: {
                anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
                readOnly: true,
                description: "When the tools were last discovered.",
              },
              statusReason: {
                type: ["string", "null"],
                maxLength: 500,
                readOnly: true,
                description:
                  "Why the server was blocked or unblocked, as the approver gave it with the status change; `null` without a reason, and again once the status changes otherwise.",
              },
              template: {
                type: ["object", "null"],
                readOnly: true,
                description:
                  "The catalog template and its version the server was registered from; `null` without one.",
                required: ["id", "version"],
                properties: { id: { type: "string" }, version: { type: "integer", minimum: 1 } },
              },
              createdAt: { $ref: "#/components/schemas/Timestamp", readOnly: true },
              updatedAt: { $ref: "#/components/schemas/Timestamp", readOnly: true },
            },
          },
          Servers: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "servers" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ServersAttributes" },
            },
          },
          ServersDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/Servers" } },
          },
          ServersListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Servers" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
          ServersCreateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "attributes"],
                properties: {
                  type: { type: "string", const: "servers" },
                  attributes: {
                    description:
                      "Either a server given directly (`name`, `url`, `prefix`, `credentialMode`), or one registered from a catalog `template`, which gives `url` and `credentialMode` and the defaults of `name`, `description` (English) and `prefix`.",
                    oneOf: [
                      { $ref: "#/components/schemas/ServerRegistrationAttributes" },
                      { $ref: "#/components/schemas/ServerTemplateRegistrationAttributes" },
                    ],
                  },
                },
              },
            },
          },
          ServerRegistrationAttributes: {
            type: "object",
            description: "A server given directly.",
            required: ["name", "url", "prefix", "owner", "credentialMode"],
            additionalProperties: false,
            properties: {
              name: { type: "string", minLength: 1, maxLength: 100 },
              description: { type: "string", maxLength: 1000, description: "Empty when left out." },
              url: { type: "string", format: "uri", maxLength: 2048 },
              prefix: { type: "string", pattern: "^[a-z][a-z0-9-]{0,19}$" },
              owner: { $ref: "#/components/schemas/ServerOwner" },
              credentialMode: {
                type: "string",
                enum: ["none", "secret_reference", "dynamic_secret", "oauth_per_person"],
              },
            },
          },
          ServerTemplateRegistrationAttributes: {
            type: "object",
            description:
              "A server registered from a catalog template (ADR 0010 §5); `url` and `credentialMode` come from the template and are not accepted.",
            required: ["owner", "template"],
            additionalProperties: false,
            properties: {
              name: {
                type: "string",
                minLength: 1,
                maxLength: 100,
                description: "The template's name when left out.",
              },
              description: {
                type: "string",
                maxLength: 1000,
                description: "The template's English description when left out.",
              },
              prefix: {
                type: "string",
                pattern: "^[a-z][a-z0-9-]{0,19}$",
                description: "The template's suggested prefix when left out.",
              },
              owner: { $ref: "#/components/schemas/ServerOwner" },
              template: {
                type: "object",
                description: "The template's id and a value for each of its URL variables.",
                required: ["id"],
                additionalProperties: false,
                properties: {
                  id: { type: "string", maxLength: 64 },
                  variables: {
                    type: "object",
                    additionalProperties: { type: "string", maxLength: 253 },
                    description: "The values of the template's URL variables, by name.",
                  },
                },
              },
            },
          },
          ServersUpdateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "id", "attributes"],
                properties: {
                  type: { type: "string", const: "servers" },
                  id: { $ref: "#/components/schemas/Id" },
                  attributes: {
                    description:
                      "The attributes to change: name, description, URL or owner, or the status or observe mode on its own. `prefix` and `credentialMode` are immutable; the credential itself is configured with `updateServerCredentials`.",
                    oneOf: [
                      {
                        type: "object",
                        title: "ServerAttributeChanges",
                        additionalProperties: false,
                        properties: {
                          name: { type: "string", minLength: 1, maxLength: 100 },
                          description: { type: "string", maxLength: 1000 },
                          url: { type: "string", format: "uri", maxLength: 2048 },
                          owner: { $ref: "#/components/schemas/ServerOwner" },
                        },
                      },
                      {
                        type: "object",
                        title: "ServerStatusChange",
                        required: ["status"],
                        additionalProperties: false,
                        properties: {
                          status: {
                            type: "string",
                            enum: ["approved", "blocked"],
                            description:
                              "`blocked` blocks an approved server, `approved` unblocks a blocked one. Needs `mcp_gateway/server#approve`.",
                          },
                          reason: {
                            type: "string",
                            minLength: 1,
                            maxLength: 500,
                            description:
                              "Why; kept as the server's `statusReason`. Never part of the event, which carries no free text.",
                          },
                        },
                      },
                      {
                        type: "object",
                        title: "ServerObserveModeChange",
                        required: ["observed"],
                        additionalProperties: false,
                        properties: {
                          observed: {
                            type: "boolean",
                            description:
                              "`true` switches observe mode on, `false` off (enforcing). Needs `mcp_gateway/server#approve`.",
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          ServerCredentialsAttributes: {
            type: "object",
            required: ["mode", "reference", "injection", "headerName", "oauth", "updatedAt"],
            properties: {
              mode: {
                type: "string",
                enum: ["none", "secret_reference", "dynamic_secret", "oauth_per_person"],
                readOnly: true,
                description:
                  "The server's credential mode, set at registration. `secret_reference` and `dynamic_secret` have a secret reference to configure, `oauth_per_person` an OAuth configuration (`oauth`), `none` nothing.",
              },
              reference: {
                type: ["string", "null"],
                maxLength: 1024,
                description:
                  "Where the credential lies: `vault://<mount>/<path>[?version=<n>]#<field>` or `azkv://<vault>/<secret>[/<version>]`, resolved for the tenant by the gateway's secret providers on every upstream request. A `dynamic_secret` is in Vault. Never a value; `null` while none is configured.",
              },
              injection: {
                type: ["string", "null"],
                enum: ["authorization_bearer", "header", null],
                description:
                  "How the resolved credential is sent upstream: `Authorization: Bearer <value>`, or the value as it is in the header `headerName`. `null` without a reference.",
              },
              headerName: {
                type: ["string", "null"],
                maxLength: 64,
                description:
                  "The header of `header` injection, e.g. `X-API-Key`; not one the gateway sets itself (`Content-Type`, `Accept`, `Host`, `Cookie`, `traceparent`, …), `Mcp-*` or `Proxy-*`. `null` otherwise.",
              },
              oauth: {
                anyOf: [{ $ref: "#/components/schemas/ServerOAuthAttributes" }, { type: "null" }],
                description:
                  "The OAuth configuration of an `oauth_per_person` server (ADR 0025); `null` for the other modes.",
              },
              updatedAt: {
                anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
                readOnly: true,
                description: "When the configuration last changed; `null` until it is first configured.",
              },
            },
          },
          ServerOAuthAttributes: {
            type: "object",
            required: [
              "issuer",
              "clientId",
              "clientSecretReference",
              "tokenEndpointAuthMethod",
              "scopes",
              "redirectUri",
            ],
            description:
              "How people connect their accounts at the target system (ADR 0025). Everything `null` is the default: the authorization server is discovered from the server's Protected Resource Metadata, a client is registered there (Dynamic Client Registration), and the target's scopes are asked for.",
            properties: {
              issuer: {
                type: ["string", "null"],
                format: "uri",
                description:
                  "The authorization server, for a target without Protected Resource Metadata; no resource indicator is sent then.",
              },
              clientId: {
                type: ["string", "null"],
                description: "A client registered at the target beforehand; `null` registers one.",
              },
              clientSecretReference: {
                anyOf: [{ $ref: "#/components/schemas/SecretReference" }, { type: "null" }],
                description:
                  "Where the pre-registered client's secret lies, resolved for the tenant; never a value. `null` for a public client.",
              },
              tokenEndpointAuthMethod: {
                type: ["string", "null"],
                enum: ["client_secret_basic", "client_secret_post", "none", null],
                description: "How the pre-registered client authenticates; `null` without one.",
              },
              scopes: {
                type: ["array", "null"],
                items: { type: "string" },
                description: "The scopes to ask for; `null` asks for the target's.",
              },
              redirectUri: {
                type: ["string", "null"],
                format: "uri",
                readOnly: true,
                description:
                  "The callback URL of this server on the tenant origin, to register with a pre-registered client; `null` when the tenant origin is not known.",
              },
            },
          },
          ServerCredentials: {
            type: "object",
            required: ["type", "id", "attributes"],
            properties: {
              type: { type: "string", const: "server-credentials" },
              id: { $ref: "#/components/schemas/Id", description: "The server's id." },
              attributes: { $ref: "#/components/schemas/ServerCredentialsAttributes" },
            },
          },
          ServerCredentialsDocument: {
            type: "object",
            required: ["data"],
            properties: { data: { $ref: "#/components/schemas/ServerCredentials" } },
          },
          ServerCredentialsUpdateDocument: {
            type: "object",
            required: ["data"],
            properties: {
              data: {
                type: "object",
                required: ["type", "id", "attributes"],
                properties: {
                  type: { type: "string", const: "server-credentials" },
                  id: { $ref: "#/components/schemas/Id", description: "The server's id." },
                  attributes: {
                    description:
                      "The whole configuration. For `secret_reference` and `dynamic_secret`: a `reference` sent as `Authorization: Bearer`, a `reference` sent in the header `headerName`, or `reference: null` alone, which removes it. For `oauth_per_person`: `oauth`, or `oauth: null`, which goes back to discovery and registration.",
                    oneOf: [
                      {
                        type: "object",
                        title: "ServerCredentialBearer",
                        required: ["reference", "injection"],
                        additionalProperties: false,
                        properties: {
                          reference: { $ref: "#/components/schemas/SecretReference" },
                          injection: { type: "string", const: "authorization_bearer" },
                        },
                      },
                      {
                        type: "object",
                        title: "ServerCredentialHeader",
                        required: ["reference", "injection", "headerName"],
                        additionalProperties: false,
                        properties: {
                          reference: { $ref: "#/components/schemas/SecretReference" },
                          injection: { type: "string", const: "header" },
                          headerName: {
                            type: "string",
                            maxLength: 64,
                            pattern: "^[!#$%&'*+.^_`|~0-9A-Za-z-]+$",
                            description:
                              "Not one the gateway sets itself (`Content-Type`, `Accept`, `Host`, `Cookie`, `traceparent`, …), `Mcp-*` or `Proxy-*`.",
                          },
                        },
                      },
                      {
                        type: "object",
                        title: "ServerCredentialRemoval",
                        required: ["reference"],
                        additionalProperties: false,
                        properties: { reference: { type: ["string", "null"], enum: [null] } },
                      },
                      {
                        type: "object",
                        title: "ServerOAuthConfiguration",
                        required: ["oauth"],
                        additionalProperties: false,
                        properties: {
                          oauth: {
                            type: ["object", "null"],
                            additionalProperties: false,
                            description:
                              "What replaces discovery or registration; left-out members are discovered, registered or the target's. `clientSecretReference` and `tokenEndpointAuthMethod` need `clientId`, and `clientSecretReference` needs `issuer`, so the secret goes only to the issuer named here; a secret needs a method other than `none` (`client_secret_basic` by default), `none` no secret.",
                            properties: {
                              issuer: { type: "string", format: "uri", maxLength: 2048 },
                              clientId: { type: "string", minLength: 1, maxLength: 256 },
                              clientSecretReference: { $ref: "#/components/schemas/SecretReference" },
                              tokenEndpointAuthMethod: {
                                type: "string",
                                enum: ["client_secret_basic", "client_secret_post", "none"],
                              },
                              scopes: {
                                type: "array",
                                minItems: 1,
                                maxItems: 50,
                                items: { type: "string", pattern: "^[\\x21\\x23-\\x5b\\x5d-\\x7e]{1,256}$" },
                              },
                            },
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          SecretReference: {
            type: "string",
            maxLength: 1024,
            pattern: "^(vault|azkv)://",
            description:
              "A secret reference, never a value: `vault://<mount>/<path>[?version=<n>]#<field>` or `azkv://<vault>/<secret>[/<version>]`.",
          },
          ToolsAttributes: {
            type: "object",
            required: [
              "name",
              "exposedName",
              "title",
              "description",
              "inputSchema",
              "outputSchema",
              "annotations",
              "status",
              "definitionHash",
              "approvedDefinitionHash",
              "approvedAt",
              "createdAt",
              "updatedAt",
            ],
            properties: {
              name: { type: "string", description: "The tool's name at the server." },
              exposedName: {
                type: "string",
                maxLength: 64,
                pattern: "^[a-zA-Z0-9_-]+$",
                description:
                  "The name clients see: `<prefix>__<name>`, or a derived name that fits (ADR 0002 §3.3). It never changes once stored.",
              },
              title: { type: ["string", "null"] },
              description: { type: ["string", "null"] },
              inputSchema: { type: "object", description: "The JSON Schema of the arguments, as listed." },
              outputSchema: { type: ["object", "null"] },
              annotations: { type: ["object", "null"] },
              status: {
                type: "string",
                enum: ["pending_approval", "approved", "changed", "rejected"],
                description:
                  "Where the tool's definition stands (ADR 0013 §2): `pending_approval` until a definition of it is approved, `approved` while the listed definition is the pinned one, `changed` while a new definition waits for re-approval, `rejected` when the listed definition was refused. Only an `approved` tool is served.",
              },
              definitionHash: {
                type: "string",
                pattern: "^[0-9a-f]{64}$",
                description: "SHA-256 of the canonical JSON (RFC 8785) of the listed definition.",
              },
              approvedDefinitionHash: {
                type: ["string", "null"],
                pattern: "^[0-9a-f]{64}$",
                description: "The pinned hash: of the definition last approved; `null` until one is.",
              },
              approvedAt: {
                anyOf: [{ $ref: "#/components/schemas/Timestamp" }, { type: "null" }],
                description: "When the pinned definition was approved.",
              },
              createdAt: { $ref: "#/components/schemas/Timestamp" },
              updatedAt: { $ref: "#/components/schemas/Timestamp" },
            },
          },
          Tools: {
            type: "object",
            required: ["type", "id", "attributes", "relationships"],
            properties: {
              type: { type: "string", const: "tools" },
              id: { $ref: "#/components/schemas/Id" },
              attributes: { $ref: "#/components/schemas/ToolsAttributes" },
              relationships: {
                type: "object",
                required: ["server"],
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
                },
              },
            },
          },
          ToolsListDocument: {
            type: "object",
            required: ["data", "links"],
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Tools" } },
              links: { $ref: "#/components/schemas/ListLinks" },
            },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
