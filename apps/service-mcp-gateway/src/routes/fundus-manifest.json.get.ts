import { manifestSchema } from "@funduslabs/manifest";
import { manifest } from "@fundusstack/mcp-gateway-contracts";
import { describeOperation } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { operationResponses } from "../http/middlewares/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getEarlierManifest",
    tags: ["system"],
    summary: "The gateway's manifest in the earlier format",
    deprecated: true,
    description:
      "The manifest of the gateway in the earlier format, the object `manifest` of `@fundusstack/mcp-gateway-contracts`. A platform that knows `/.well-known/fundus-manifest` (`getManifest`) asks here only when that answers `404`; an earlier platform reads only this path. It stays until no supported platform reads it (FUN-130 part B). Public, as it holds no tenant data.",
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
                  examples: [["/v1/mcp/{id}"]],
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

/** `GET /fundus-manifest.json`: the gateway's manifest in the earlier format. */
export default defineHandler({
  middleware: [
    describeOperation({ operationId: "getEarlierManifest" }),
    operationResponses({ "200": { contentType: "application/json", schema: manifestSchema } }),
  ],
  handler: () => ({ status: 200, document: manifest }),
});
