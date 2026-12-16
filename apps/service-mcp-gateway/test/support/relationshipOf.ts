import type { FakePlatform } from "@fundusstack/testing";

/** A relationship as the fake platform writes it. */
export type TestRelationship = Parameters<FakePlatform["writeRelationships"]>[0][number];

/** An object or subject reference, `<type>:<id>` or `<type>:<id>#<relation>`. */
function referenceOf(text: string): { type: string; id: string; relation?: string } {
  const [object = "", relation] = text.split("#");
  const separator = object.lastIndexOf(":");
  if (separator <= 0) throw new Error(`"${text}" is not <type>:<id>.`);
  return {
    type: object.slice(0, separator),
    id: object.slice(separator + 1),
    ...(relation === undefined ? {} : { relation }),
  };
}

/** Reads `<resource>#<relation>@<subject>`. */
export function relationshipOf(text: string): TestRelationship {
  const at = text.indexOf("@");
  const resourceText = text.slice(0, at);
  const hash = resourceText.lastIndexOf("#");
  if (at <= 0 || hash <= 0) throw new Error(`"${text}" is not <resource>#<relation>@<subject>.`);
  const { type, id } = referenceOf(resourceText.slice(0, hash));
  return {
    resource: { type, id },
    relation: resourceText.slice(hash + 1),
    subject: referenceOf(text.slice(at + 1)),
  } as TestRelationship;
}
