import type { ISpiceDbEndpoint } from "@fundusstack/testing-sdk/environment";
import type { TestRelationship } from "./relationshipOf.ts";

/** A subject filter of SpiceDB's HTTP API. */
function subjectFilterOf(subject: TestRelationship["subject"]): Record<string, unknown> {
  return {
    subjectType: subject.type,
    optionalSubjectId: subject.id,
    ...(subject.relation === undefined ? {} : { optionalRelation: { relation: subject.relation } }),
  };
}

/** Sends a request to SpiceDB's HTTP API with the preshared key; fails unless it answers 200. */
async function postToSpiceDb(spiceDb: ISpiceDbEndpoint, path: string, body: unknown): Promise<string> {
  const response = await fetch(`${spiceDb.url}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${spiceDb.presharedKey}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`SpiceDB answered ${response.status} to ${path}: ${text}`);
  return text;
}

/**
 * Writes a relationship into SpiceDB itself (`touch`), past the platform,
 * as the platform writes its own: the steps that set up what the scenario
 * needs and no API of the platform shows.
 */
export async function writeRelationship(
  spiceDb: ISpiceDbEndpoint,
  relationship: TestRelationship,
): Promise<void> {
  const { resource, relation, subject } = relationship;
  await postToSpiceDb(spiceDb, "/v1/relationships/write", {
    updates: [
      {
        operation: "OPERATION_TOUCH",
        relationship: {
          resource: { objectType: resource.type, objectId: resource.id },
          relation,
          subject: {
            object: { objectType: subject.type, objectId: subject.id },
            ...(subject.relation === undefined ? {} : { optionalRelation: subject.relation }),
          },
        },
      },
    ],
  });
}

/** Whether SpiceDB holds exactly this relationship, read fully consistent. */
export async function hasRelationship(
  spiceDb: ISpiceDbEndpoint,
  relationship: TestRelationship,
): Promise<boolean> {
  const { resource, relation, subject } = relationship;
  const text = await postToSpiceDb(spiceDb, "/v1/relationships/read", {
    consistency: { fullyConsistent: true },
    relationshipFilter: {
      resourceType: resource.type,
      optionalResourceId: resource.id,
      optionalRelation: relation,
      optionalSubjectFilter: subjectFilterOf(subject),
    },
  });
  // The answer is a stream: one JSON object per line, each with one relationship.
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as { result?: { relationship?: { subject?: SpiceDbSubject } } })
    .some(
      (line) => (line.result?.relationship?.subject?.optionalRelation ?? "") === (subject.relation ?? ""),
    );
}

/** A subject as SpiceDB's HTTP API answers it. */
interface SpiceDbSubject {
  readonly optionalRelation?: string;
}
