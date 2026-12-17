import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Server } from "../interfaces/Server.ts";

/** Statuses of a server the client knows. */
const STATUSES: readonly unknown[] = [
  "discovery_pending",
  "pending_approval",
  "approved",
  "rejected",
  "blocked",
];

/** Credential modes of a server the client knows. */
const CREDENTIAL_MODES: readonly unknown[] = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
];

/** Next steps of a pending discovery the client knows, and `null`. */
const NEXT_STEPS: readonly unknown[] = ["connect_account", "configure_credentials", null];

/** Whether a value is a timestamp. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is `null`, missing (a gateway before catalog templates) or the template a server was registered from. */
function isTemplateReference(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const reference = value as Record<string, unknown> | undefined;
  return (
    typeof reference === "object" && typeof reference.id === "string" && typeof reference.version === "number"
  );
}

/**
 * The server of a `servers` resource object. Every attribute a caller
 * decides on is checked (owner, status, times); anything else is a
 * malformed answer of `operation`.
 */
export function toServer(value: unknown, operation: string): IResult<Server, ApiError> {
  const serverResource = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "servers" });
  if (!serverResource.isOk) return serverResource;
  const server = serverResource.value;
  const owner = server.owner as Record<string, unknown> | null | undefined;
  if (
    typeof server.name !== "string" ||
    typeof server.description !== "string" ||
    typeof server.url !== "string" ||
    typeof server.prefix !== "string" ||
    typeof owner !== "object" ||
    owner === null ||
    (owner.type !== "user" && owner.type !== "team") ||
    typeof owner.id !== "string" ||
    !CREDENTIAL_MODES.includes(server.credentialMode) ||
    !STATUSES.includes(server.status) ||
    (server.observed !== undefined && typeof server.observed !== "boolean") ||
    !NEXT_STEPS.includes(server.discoveryNextStep) ||
    (server.discoveredAt !== null && !isTime(server.discoveredAt)) ||
    !isTemplateReference(server.template) ||
    !isTime(server.createdAt) ||
    !isTime(server.updatedAt)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  // A gateway before observe mode does not send `observed`: it enforces every server.
  return ok({
    ...server,
    template: server.template ?? null,
    observed: server.observed ?? false,
  } as unknown as Server);
}
