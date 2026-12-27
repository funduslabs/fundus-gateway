import { describeOperation } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { operationResponses } from "../../services/operationResponses.ts";
import { manifest } from "../../constants/manifest.ts";
import { manifestSchema } from "@fundusstack/platform-sdk/manifest";

/** Localized text in the OpenAPI document. */
const localizedText = {
  type: "object",
  description: "Localized text, at least in English and German.",
  required: ["en", "de"],
  additionalProperties: { type: "string" },
};

defineRouteMeta({
  openAPI: {
    operationId: "getManifest",
    tags: ["system"],
    summary: "The gateway's manifest",
    description:
      "The manifest of the gateway in the format of `@fundusstack/platform-sdk/manifest`: slug, names, the platform versions it works with, the tenant-wide permissions besides `mcp-gateway.use`, the SpiceDB schema fragment, the events that are notifications with their templates, and the OAuth protected resources below `/api/mcp-gateway`. The console's pages and navigation are not part of it: the platform loads them from the module configuration of the console module. The platform reads it from the service address at start and whenever it refreshes its products; it is public, as it holds no tenant data.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address, where the platform reads it.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    responses: {
      "200": {
        description: "The manifest.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              description:
                "`@fundusstack/platform-sdk/manifest` holds the full schema; the members of the earlier format are listed without their items.",
              required: [
                "slug",
                "name",
                "description",
                "requiredPlatformVersion",
                "permissions",
                "schema",
                "notifications",
                "oauthResources",
              ],
              properties: {
                slug: { type: "string", const: "mcp-gateway" },
                name: { ...localizedText, examples: [{ en: "MCP Gateway", de: "MCP-Gateway" }] },
                description: localizedText,
                requiredPlatformVersion: { type: "string", examples: ["^0.2"] },
                permissions: {
                  type: "array",
                  items: {
                    type: "object",
                    required: ["name", "title", "description"],
                    properties: {
                      name: { type: "string", examples: ["approve_servers"] },
                      title: localizedText,
                      description: localizedText,
                    },
                  },
                },
                schema: {
                  type: "string",
                  description: "The SpiceDB schema fragment of the namespace `mcp_gateway/`.",
                },
                notifications: {
                  type: "array",
                  items: {
                    type: "object",
                    required: ["event", "title", "body"],
                    properties: {
                      event: { type: "string", examples: ["mcp-gateway.server.registered"] },
                      title: localizedText,
                      body: localizedText,
                    },
                  },
                },
                oauthResources: {
                  type: "array",
                  items: { type: "string" },
                  examples: [["/v1/mcp/{virtualServer}"]],
                },
              },
            },
          },
        },
      },
    },
    security: [],
    "x-fundus-permission": "public",
    "x-fundus-protocol": "fundus-manifest",
    "x-fundus-events": [],
  },
});

/** `GET /.well-known/fundus-manifest`: the gateway's manifest. */
export default defineHandler({
  middleware: [
    describeOperation({ operationId: "getManifest" }),
    operationResponses({ "200": { contentType: "application/json", schema: manifestSchema } }),
  ],
  handler: () => ({ status: 200, document: manifest }),
});
