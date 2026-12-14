import { manifestSchema } from "@funduslabs/manifest";
import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { describeOperation } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { operationResponses } from "../http/middlewares/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getManifest",
    tags: ["system"],
    summary: "The gateway's manifest",
    description:
      "The manifest of the gateway, the object `manifest` of `@funduslabs/mcp-gateway-contracts`, so the published contracts and the served manifest are the same. The platform reads it from the service address at start and whenever it refreshes its products; it is public, as it holds no tenant data.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address, where the platform reads it.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    responses: {
      "200": {
        description: "The manifest, validated by the platform with `@funduslabs/manifest`.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              description:
                "Manifest version 1; `@funduslabs/manifest` holds its full schema. Only the members every manifest has are listed here; optional ones (`permissions`, `schema`, `events`, `navigation`, `apiRoutes`, `oauthResources`, `slots`) follow the same schema.",
              required: [
                "manifestVersion",
                "id",
                "name",
                "version",
                "requiredPlatformVersion",
                "eventPrefix",
                "module",
              ],
              properties: {
                manifestVersion: { type: "integer", const: 1 },
                id: { type: "string", const: "mcp-gateway" },
                name: {
                  type: "object",
                  description: "Localized text.",
                  required: ["en", "de"],
                  additionalProperties: { type: "string" },
                  examples: [{ en: "MCP Gateway", de: "MCP-Gateway" }],
                },
                description: {
                  type: "object",
                  description: "Localized text.",
                  required: ["en", "de"],
                  additionalProperties: { type: "string" },
                },
                version: { type: "string", examples: ["0.1.0"] },
                requiredPlatformVersion: { type: "string", examples: ["^0.1"] },
                eventPrefix: { type: "string", const: "mcp_gateway" },
                module: {
                  type: "object",
                  required: ["entry"],
                  properties: { entry: { type: "string", examples: ["/mf-manifest.json"] } },
                },
                oauthResources: {
                  type: "array",
                  items: { type: "string" },
                  examples: [["/mcp/{virtualServer}"]],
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

/** `GET /fundus-manifest.json`: The gateway's manifest. */
export default defineHandler({
  middleware: [
    describeOperation({ operationId: "getManifest" }),
    operationResponses({ "200": { contentType: "application/json", schema: manifestSchema } }),
  ],
  handler: () => ({ status: 200, document: manifest }),
});
