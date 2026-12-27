import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { reidentificationPathSchema } from "../../../../../../modules/reidentifications/schemas/reidentificationPathSchema.ts";
import { revealedReidentificationDocumentSchema } from "../../../../../../modules/reidentifications/schemas/revealedReidentificationDocumentSchema.ts";
import { revealReidentification } from "../../../../../../modules/reidentifications/services/revealReidentification.ts";

defineRouteMeta({
  openAPI: {
    operationId: "revealReidentification",
    tags: ["reidentifications"],
    summary: "Reveal a re-identification",
    description:
      "Shows the requester of an approved re-identification, once and within the reveal window, who is behind the pseudonym (`meta.identity`): the user id, the display name as the platform shows it to the requester (`null` when the platform does not show that user to them), and the client of each cited record. The reveal is recorded with `mcp-gateway.pseudonym.reidentified`, which carries only the approval id; the identity is stored, logged and sent nowhere else, and the answer is not cached (`Cache-Control: no-store`). If the answer is lost, the requester asks again. Needs `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`; anyone but the requester is `403` `not_requester`. Anyone without both permissions is refused with `403` `permission_missing`, before anything is looked up; only people hold `mcp-gateway.reidentify_audit`, so a service account never passes. A re-identification that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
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
          "A caller without `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit` (`code`: `permission_missing`), such as a service account, before anything is looked up; or anyone but the requester (`not_requester`).",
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
    "x-fundus-permission": "mcp-gateway.reidentify_audit",
    "x-fundus-events": ["mcp-gateway.pseudonym.reidentified", "mcp-gateway.reidentification.closed"],
  },
});

/** `POST /v1/reidentifications/{id}/reveal`: Reveal a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("revealReidentification"),
    operationResponses({
      "200": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: revealedReidentificationDocumentSchema,
        headers: ["ETag", "Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, reidentificationPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await revealReidentification(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
