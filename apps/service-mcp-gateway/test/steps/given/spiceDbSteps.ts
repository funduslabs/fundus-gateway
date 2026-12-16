import { Given } from "@cucumber/cucumber";
import { interpolate } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { relationshipOf } from "../../support/relationshipOf.ts";

/**
 * Deletes a relationship in SpiceDB itself, past the platform, as when the
 * platform removed a user or an object lost its tenant meanwhile: the
 * platform then refuses the gateway's next write about it.
 */
Given("SpiceDB lost the relationship {string}", async function (this: GatewayWorld, text: string) {
  const { resource, relation, subject } = relationshipOf(interpolate(text, this.values));
  const { url, presharedKey } = this.fakePlatform.spiceDb;
  const response = await fetch(`${url}/v1/relationships/delete`, {
    method: "POST",
    headers: { authorization: `Bearer ${presharedKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      relationshipFilter: {
        resourceType: resource.type,
        optionalResourceId: resource.id,
        optionalRelation: relation,
        optionalSubjectFilter: {
          subjectType: subject.type,
          optionalSubjectId: subject.id,
          ...(subject.relation === undefined ? {} : { optionalRelation: { relation: subject.relation } }),
        },
      },
    }),
  });
  if (!response.ok) throw new Error(`SpiceDB answered ${response.status}: ${await response.text()}`);
});
