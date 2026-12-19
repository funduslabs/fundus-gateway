import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IServer } from "../interfaces/IServer.ts";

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

/** Whether a value is `null` or the template a server was registered from. */
function isTemplateReference(value: unknown): value is IServer["template"] {
  return (
    value === null ||
    (isRecord(value) && typeof value["id"] === "string" && typeof value["version"] === "number")
  );
}

/** Whether a value is the owner of a server: a user or a team. */
function isOwner(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value["type"] === "user" || value["type"] === "team") &&
    typeof value["id"] === "string"
  );
}

/** Whether the attributes of a server hold everything a caller decides on but its template and observe mode. */
function isServer(
  server: IResourceAttributes,
): server is IResourceAttributes & Omit<IServer, "template" | "isObserved"> {
  return hasRegistration(server) && hasState(server);
}

/** Whether the attributes of a server hold its names, URL, prefix and owner. */
function hasRegistration(server: IResourceAttributes): boolean {
  return (
    typeof server.name === "string" &&
    typeof server.description === "string" &&
    typeof server.url === "string" &&
    typeof server.prefix === "string" &&
    isOwner(server.owner)
  );
}

/** Whether the attributes of a server hold its credential mode, status, discovery and times. */
function hasState(server: IResourceAttributes): boolean {
  return (
    CREDENTIAL_MODES.includes(server.credentialMode) &&
    STATUSES.includes(server.status) &&
    NEXT_STEPS.includes(server.discoveryNextStep) &&
    (server.discoveredAt === null || isTime(server.discoveredAt)) &&
    isTime(server.createdAt) &&
    isTime(server.updatedAt)
  );
}

/**
 * The server of a `servers` resource object. Every attribute a caller
 * decides on is checked (owner, status, times); anything else is a
 * malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The server, or `internal` (`502`) for a malformed answer.
 */
export function toServer(value: unknown, operation: string): IResult<IServer, ApiError> {
  const serverResource = jsonApi.toResource<IResourceAttributes>(value, { operation, type: "servers" });
  if (!serverResource.isOk) return serverResource;
  const server = serverResource.value;
  // A gateway before catalog templates does not send `template`; one before observe mode does not send
  // `isObserved`: it enforces every server.
  const template = server.template === undefined ? null : server.template;
  const isObserved = server.isObserved === undefined ? false : server.isObserved;
  if (!isServer(server) || !isTemplateReference(template) || typeof isObserved !== "boolean") {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...server, template, isObserved });
}
