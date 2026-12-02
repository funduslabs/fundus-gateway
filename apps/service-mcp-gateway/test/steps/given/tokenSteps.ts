import { Given } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { requestPlatformAccessToken } from "../../support/tokens/requestPlatformAccessToken.ts";
import { signWithForeignKey } from "../../support/tokens/signWithForeignKey.ts";
import { withChangedClaim } from "../../support/tokens/withChangedClaim.ts";

Given(
  "{string} holds a product JWT as {string}",
  async function (this: GatewayWorld, name: string, valueName: string) {
    const principal = requirePrincipal(this, name);
    this.values.set(valueName, await this.fakePlatform.mintProductJwt({ principalId: principal.id }));
  },
);

Given(
  "{string} holds a product JWT whose claim {string} is changed to {string} as {string}",
  async function (this: GatewayWorld, name: string, claim: string, value: string, valueName: string) {
    const principal = requirePrincipal(this, name);
    const jwt = await this.fakePlatform.mintProductJwt({ principalId: principal.id });
    this.values.set(valueName, withChangedClaim(jwt, claim, value));
  },
);

Given(
  "{string} holds a product JWT signed with a key the platform never published as {string}",
  async function (this: GatewayWorld, name: string, valueName: string) {
    const principal = requirePrincipal(this, name);
    this.values.set(
      valueName,
      signWithForeignKey(await this.fakePlatform.mintProductJwt({ principalId: principal.id })),
    );
  },
);

Given(
  "the gateway holds its platform access token for {string} as {string}",
  async function (this: GatewayWorld, organization: string, valueName: string) {
    const { tenantId } = requireOrganization(this, organization);
    this.values.set(valueName, await requestPlatformAccessToken(this.fakePlatform.url, tenantId));
  },
);
