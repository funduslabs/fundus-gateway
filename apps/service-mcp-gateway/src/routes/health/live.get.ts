import { describeOperation, handleLiveness } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";

defineRouteMeta({
  openAPI: {
    operationId: "getLiveness",
    tags: ["system"],
    summary: "Liveness of the process",
    description:
      "Health check (draft-inadarei-api-health-check) for liveness probes: `pass` while the process runs and answers requests. It checks no dependency, so a slow database never restarts the container. Called directly at the service address, without a credential.",
    servers: [
      {
        url: "http://{serviceHost}",
        description: "The internal service address, where probes call it.",
        variables: { serviceHost: { default: "mcp-gateway:3000" } },
      },
    ],
    responses: {
      "200": {
        description: "The process is live.",
        headers: { "Cache-Control": { $ref: "#/components/headers/NoStore" } },
        content: {
          "application/health+json": {
            schema: {
              type: "object",
              required: ["status"],
              properties: { status: { type: "string", const: "pass" } },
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

/** `GET /health/live`: Liveness of the process. */
export default defineHandler({
  middleware: [describeOperation({ operationId: "getLiveness" })],
  handler: () => handleLiveness(),
});
