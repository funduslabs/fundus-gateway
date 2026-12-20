import type { IFakePlatform, IFakeSecretProvider } from "@fundusstack/testing";
import { testSecrets } from "./testSecrets.ts";

/**
 * The fake platform, giving every organisation it adds the `testSecrets` in
 * the fake secret provider, which holds secrets by tenant: the gateway asks
 * the provider for its references with its own token of the tenant.
 */
export function withTestSecrets(
  fakePlatform: IFakePlatform,
  secretProvider: IFakeSecretProvider,
): IFakePlatform {
  const { addOrganization } = fakePlatform;
  return {
    ...fakePlatform,
    addOrganization: async (isEnabled) => {
      const organization = await addOrganization(isEnabled);
      for (const [reference, secret] of Object.entries(testSecrets)) {
        secretProvider.setSecret({ tenantId: organization.tenantId, reference, secret });
      }
      return organization;
    },
  };
}
