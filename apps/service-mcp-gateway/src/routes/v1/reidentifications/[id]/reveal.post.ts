import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  reidentificationPathSchema,
  revealedReidentificationDocumentSchema,
  revealReidentification,
} from "../../../../modules/reidentifications/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "revealReidentification",
    tags: ["reidentifications"],
    summary: "Reveal a re-identification",
    description:
      "Shows the requester of an approved re-identification, once and within the reveal window, who is behind the pseudonym (`meta.identity`): the user id, the display name as the platform shows it to the requester (`null` when the platform does not show that user to them), and the client of each cited record. The reveal is recorded with `mcp_gateway.pseudonym_reidentified`, which carries only the approval id; the identity is stored, logged and sent nowhere else, and the answer is not cached (`Cache-Control: no-store`). If the answer is lost, the requester asks again. Needs `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`; anyone but the requester is `403` `not_requester`. A service account is refused with `403` `person_required` and anyone without both permissions with `403` `permission_missing`, before anything is looked up. A re-identification that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    responses: {
      "200": {
        description: "OK",
        headers: {
          ETag: { $ref: "#/components/headers/ETag" },
          "Cache-Control": { $ref: "#/components/headers/NoStore" },
        },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/RevealedReidentificationDocument" },
          },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "A service account (`code`: `person_required`), a caller without `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit` (`permission_missing`), both before anything is looked up; or anyone but the requester (`not_requester`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The identity was revealed already (`code`: `already_revealed`), the re-identification is not approved (`reidentification_not_approved`), its reveal window has passed (`reveal_window_closed`), the person was deleted, which closes it (`subject_erased`), or it was requested before a recorded database restore, which closes it (`reidentification_restored`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.reidentify_audit and mcp_gateway.read_audit, the requester only",
    "x-fundus-events": ["mcp_gateway.pseudonym_reidentified", "mcp_gateway.reidentification_closed"],
  },
});

/** `POST /v1/reidentifications/{id}/reveal`: Reveal a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("revealReidentification"),
    operationResponses({
      "200": {
        contentType: jsonApiMediaType,
        schema: revealedReidentificationDocumentSchema,
        headers: ["ETag", "Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, reidentificationPathSchema);
    return revealReidentification(readRequestContext(event), path.id);
  },
});
