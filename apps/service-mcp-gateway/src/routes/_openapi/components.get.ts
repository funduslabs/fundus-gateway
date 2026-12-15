import { defineHandler, defineRouteMeta } from "nitro";
import { answerNotFound } from "../../http/answerNotFound.ts";

// The shared OpenAPI components of the gateway API (.docs/api.md §2): security schemes, schemas, responses, parameters and
// headers that operations of more than one module reference with
// `$ref: "#/components/..."`. Nitro reads route metadata only from route
// files and merges every `$global.components` into `/_openapi.json`, so
// this route exists to carry them; it answers 404 like an unknown path.
// Its own path, `/_openapi/components`, is internal and left out of the
// snapshot. Only literals survive Nitro's static read: no identifiers,
// spreads, template strings, calls or negative numbers. Every schema with a
// zod twin has it named after the component (`Error` -> `errorSchema`).
defineRouteMeta({
  openAPI: {
    tags: ["internal"],
    summary: "Carrier of the shared OpenAPI components; always 404",
    $global: {
      components: {
        securitySchemes: {
          bearerToken: {
            type: "http",
            scheme: "bearer",
            description:
              "At the tenant origin: a personal access token, a service account token or an OAuth access token the platform issued for the gateway. The platform proxy authenticates it and forwards the request with a product JWT (`aud: mcp-gateway`), the only credential the service itself accepts.",
          },
          sessionCookie: {
            type: "apiKey",
            in: "cookie",
            name: "fundus_session",
            description:
              "At the tenant origin: the session of a person signed in to the console. The platform proxy authenticates it and forwards the request with a product JWT.",
          },
          oauth: {
            type: "oauth2",
            description:
              "The platform's authorization server, through which MCP clients obtain an access token for the gateway (authorization code with PKCE).",
            flows: {
              authorizationCode: {
                authorizationUrl: "https://acme.example.com/api/platform/v1/auth/oauth/authorize",
                tokenUrl: "https://acme.example.com/api/platform/v1/auth/oauth/token",
                refreshUrl: "https://acme.example.com/api/platform/v1/auth/oauth/token",
                scopes: {},
              },
            },
          },
        },
        schemas: {
          Id: {
            type: "string",
            format: "uuid",
            description: "The id of a resource of the gateway, a UUIDv7 (RFC 9562).",
          },
          PlatformId: {
            type: "string",
            description:
              "The id of a resource of the platform (a tenant, user, team or service account), as the platform issues it.",
          },
          Timestamp: { type: "string", format: "date-time" },
          PlatformEvent: {
            type: "object",
            description:
              "A `FundusEvent` of the platform (`source`: `fundus-platform`), as it delivers it to a product's webhook subscriber. The gateway reads `data.userId` of `user.deleted` and `user.deactivated`, and `data.licenseId`, `data.productId` and `data.dataRetainedUntil` of `license.*`.",
            required: ["id", "type", "source", "tenantId", "actor", "occurredAt", "data"],
            properties: {
              id: { type: "string", examples: ["evt_01jbz3m7r2k8w5v9x4q6n0t1hc"] },
              type: { type: "string", examples: ["user.deleted"] },
              source: { type: "string", const: "fundus-platform" },
              tenantId: { type: "string", examples: ["ten_01jbz3m7r2k8w5v9x4q6n0t1hc"] },
              actor: { type: "object" },
              occurredAt: { $ref: "#/components/schemas/Timestamp" },
              data: { type: "object" },
            },
          },
          ResourceIdentifier: {
            type: "object",
            required: ["type", "id"],
            properties: { type: { type: "string" }, id: { type: "string" } },
          },
          ListLinks: {
            type: "object",
            properties: {
              self: { type: "string" },
              prev: { type: ["string", "null"] },
              next: { type: ["string", "null"] },
            },
          },
          Error: {
            type: "object",
            required: ["status", "code", "title"],
            properties: {
              id: { type: "string" },
              status: { type: "string", examples: ["404"] },
              code: {
                type: "string",
                description: "FundusError code from @funduslabs/core.",
                examples: ["not_found"],
              },
              title: { type: "string" },
              detail: { type: "string" },
              source: {
                type: "object",
                properties: {
                  pointer: { type: "string" },
                  parameter: { type: "string" },
                  header: { type: "string" },
                },
              },
              meta: { type: "object", properties: { traceId: { type: "string" } } },
            },
          },
          ErrorDocument: {
            type: "object",
            required: ["errors"],
            properties: { errors: { type: "array", items: { $ref: "#/components/schemas/Error" } } },
          },
        },
        responses: {
          BadRequest: {
            description: "Invalid query parameters, headers or document (`code`: `invalid_request`).",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          Unauthorized: {
            description:
              "No valid product JWT (`code`: `unauthenticated`): none, one that is not the platform's, expired, or for another audience. Callers at the tenant origin get the platform's 401 before the request reaches the gateway.",
            headers: { "WWW-Authenticate": { schema: { type: "string", examples: ["Bearer"] } } },
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          Forbidden: {
            description:
              "The caller lacks the tenant-wide permission the operation needs (`code`: `permission_missing`); nothing is hidden by it, so it is not a 404.",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          NotFound: {
            description: "Missing or not permitted; both are 404 (`code`: `not_found`).",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          PreconditionFailed: {
            description: "`If-Match` does not match the current `ETag` (`code`: `precondition_failed`).",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          PreconditionRequired: {
            description: "`If-Match` is missing (`code`: `precondition_required`).",
            content: {
              "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
            },
          },
          NoContent: { description: "Done." },
        },
        parameters: {
          PageSize: {
            name: "page[size]",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 200, default: 50 },
          },
          PageAfter: {
            name: "page[after]",
            in: "query",
            schema: { type: "string" },
            description: "Cursor from `links.next`.",
          },
          PageBefore: {
            name: "page[before]",
            in: "query",
            schema: { type: "string" },
            description: "Cursor from `links.prev`.",
          },
          IfMatch: {
            name: "If-Match",
            in: "header",
            required: true,
            schema: { type: "string" },
            description: "Strong `ETag` of the resource.",
          },
          IdempotencyKey: {
            name: "Idempotency-Key",
            in: "header",
            schema: { type: "string", maxLength: 255 },
          },
          Id: { name: "id", in: "path", required: true, schema: { $ref: "#/components/schemas/Id" } },
        },
        headers: {
          ETag: { schema: { type: "string" }, description: "Strong entity tag of the resource." },
          NoStore: {
            description: "The answer is never cached.",
            schema: { type: "string", examples: ["no-store"] },
          },
        },
      },
    },
  },
});

/** Answers like an unknown path: this route only carries the components above. */
export default defineHandler(answerNotFound);
