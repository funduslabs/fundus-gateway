import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { describeOperation } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { operationResponses } from "../http/middlewares/index.ts";
import { manifestDocumentSchema } from "../shared/schemas/manifestDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getManifest",
    tags: ["system"],
    summary: "The gateway's manifest",
    description:
      "The manifest of the gateway (ADR G-0016 §6), the object `manifest` of `@funduslabs/mcp-gateway-contracts`, so the published contracts and the served manifest are the same. The platform reads it from the service address at start and whenever it refreshes its products; it is public, as it holds no tenant data.",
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
              required: ["id", "name", "version", "requiredPlatformVersion"],
              properties: {
                id: { type: "string", const: "mcp-gateway" },
                name: { type: "string", examples: ["MCP Gateway"] },
                description: { type: "string" },
                version: { type: "string", examples: ["0.1.0"] },
                requiredPlatformVersion: { type: "string", examples: ["0.x"] },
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
  },
});

/** `GET /fundus-manifest.json`: The gateway's manifest. */
export default defineHandler({
  middleware: [
    describeOperation({ operationId: "getManifest" }),
    operationResponses({ "200": { contentType: "application/json", schema: manifestDocumentSchema } }),
  ],
  handler: () => ({ status: 200, document: manifest }),
});
