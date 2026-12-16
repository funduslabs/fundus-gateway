import { describeOperation, handleVersion } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { readApplicationContext } from "../readApplicationContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getVersion",
    tags: ["system"],
    summary: "Name and version of the running build",
    description:
      "Name and version of the running build and the major versions of the API it serves. Called directly at the service address, without a credential.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { "Cache-Control": { $ref: "#/components/headers/NoStore" } },
        content: {
          "application/json": {
            schema: {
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
    security: [],
    "x-fundus-permission": "public",
    "x-fundus-events": [],
  },
});

/** `GET /version`: Name and version of the running build. */
export default defineHandler({
  middleware: [describeOperation({ operationId: "getVersion" })],
  handler: (event) => handleVersion(readApplicationContext(event)),
});
