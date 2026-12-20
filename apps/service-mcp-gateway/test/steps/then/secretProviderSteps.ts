import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

Then(
  "the secret provider resolved {string} for {string}",
  function (this: GatewayWorld, reference: string, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    const isResolved = this.environment.secretProvider.resolutions.some(
      (resolution) => resolution.tenantId === tenantId && resolution.reference === reference,
    );
    if (!isResolved) throw new Error(`The secret provider resolved no "${reference}" for "${organization}".`);
  },
);
