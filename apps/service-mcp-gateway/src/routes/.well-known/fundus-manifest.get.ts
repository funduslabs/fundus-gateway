import { describeOperation } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { operationResponses } from "../../http/middlewares/index.ts";
import { manifest } from "../../shared/manifest/manifest.ts";
import { manifestSchema } from "../../shared/manifest/manifestSchema.ts";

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
      "The manifest of the gateway in the format of `@fundusstack/manifest`: slug, names, the platform versions it works with, the tenant-wide permissions besides `mcp-gateway.use`, the SpiceDB schema fragment, the events that are notifications with their templates, and the OAuth protected resources below `/api/mcp-gateway`. Until the host loads the module configuration and the gateway sends events in the plain envelope, it also has `version`, `module`, `navigation`, `slots` and `events`. The platform reads it from the service address at start and whenever it refreshes its products; it is public, as it holds no tenant data.",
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
                "`@fundusstack/manifest` holds the full schema; the members of the earlier format are listed without their items.",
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
                      event: { type: "string", examples: ["mcp_gateway.server_registered"] },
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
                version: { type: "string", deprecated: true, examples: ["0.3.0"] },
                module: { type: "object", deprecated: true },
                navigation: { type: "array", deprecated: true },
                slots: { type: "object", deprecated: true },
                events: { type: "array", deprecated: true, items: { type: "string" } },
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
