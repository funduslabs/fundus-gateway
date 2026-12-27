import { describeOperation, handleVersion } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { readApplicationContext } from "../../../../services/readApplicationContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getVersion",
    tags: ["system"],
    summary: "Name and version of the running build",
    description:
      "The resource `versions` named by the running build: its name, its version and the major versions of the API it serves. Called directly at the service address, without a credential.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address, where probes call it.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: {
          "Cache-Control": { $ref: "#/components/headers/NoStore" },
          ETag: { $ref: "#/components/headers/ETag" },
        },
        content: {
          "application/vnd.api+json": {
            schema: {
              type: "object",
              required: ["data"],
              properties: {
                data: {
                  type: "object",
                  required: ["type", "id", "attributes"],
                  properties: {
                    type: { type: "string", const: "versions" },
                    id: {
                      type: "string",
                      description: "The name of the build.",
                      examples: ["service-mcp-gateway"],
                    },
                    attributes: {
                      type: "object",
                      required: ["name", "version", "apiVersions"],
                      properties: {
                        name: { type: "string", examples: ["service-mcp-gateway"] },
                        version: { type: "string", examples: ["1.4.0"] },
                        apiVersions: { type: "array", items: { type: "string" }, examples: [["v1"]] },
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
    security: [],
    "x-fundus-permission": "public",
    "x-fundus-events": [],
  },
});

/** `GET /api/mcp-gateway/v1/version`: Name and version of the running build. */
export default defineHandler({
  middleware: [describeOperation({ operationId: "getVersion" })],
  handler: (event) => handleVersion(readApplicationContext(event)),
});
