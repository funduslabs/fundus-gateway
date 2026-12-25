import type { GatewayWorld } from "../GatewayWorld.ts";
import { requireOrganization } from "../requireOrganization.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/** Input of `addScenarioOrganization`. */
export interface ScenarioOrganizationInput {
  /** The organisation's name in the scenario, remembered as `{name}` with its tenant id. */
  readonly name: string;
  readonly isEnabled: boolean;
  /** Where a tenant of the real platform is, instead of below the base domain. */
  readonly address?: string;
}

/**
 * Creates a named organisation, with the product `mcp-gateway` enabled or
 * not: at the fake platform, or a fresh tenant of the real one (`@platform`).
 */
export async function addScenarioOrganization(
  world: GatewayWorld,
  input: ScenarioOrganizationInput,
): Promise<void> {
  if (world.isRealPlatform) {
    const organization = await world.environment.platform.client.addOrganization(
      input.isEnabled,
      input.address,
    );
    world.realOrganizations.set(organization.tenantId, organization);
    world.organizations.set(input.name, { tenantId: organization.tenantId });
    world.values.set(`${input.name}Origin`, `https://${organization.host}`);
  } else {
    world.organizations.set(input.name, await world.fakePlatform.addOrganization(input.isEnabled));
  }
  world.values.set(input.name, requireOrganization(world, input.name).tenantId);
}

/** Enables or disables the product for a named organisation, as its operator does. */
export async function setScenarioProductEnabled(
  world: GatewayWorld,
  name: string,
  isEnabled: boolean,
): Promise<void> {
  const { tenantId } = requireOrganization(world, name);
  const organization = world.realOrganizations.get(tenantId);
  if (!world.isRealPlatform) await world.fakePlatform.setProductEnabled(tenantId, isEnabled);
  else if (organization === undefined) throw new Error(`${name} is not a tenant of the real platform.`);
  else await world.environment.platform.client.setProductEnabled(organization, isEnabled);
}

/** Input of `addScenarioPrincipal`. */
export interface ScenarioPrincipalInput {
  /** The principal's name in the scenario, remembered as `{name}` with its id. */
  readonly name: string;
  /** The name of its organisation. */
  readonly organization: string;
  readonly type: "user" | "service_account";
}

/**
 * Creates a named user or service account of a named organisation. On the
 * real platform, the owner creates it: a user signs in, a service account
 * takes an access token for the product.
 */
export async function addScenarioPrincipal(
  world: GatewayWorld,
  input: ScenarioPrincipalInput,
): Promise<void> {
  const { tenantId } = requireOrganization(world, input.organization);
  if (!world.isRealPlatform) {
    world.principals.set(input.name, await world.fakePlatform.addPrincipal({ tenantId, type: input.type }));
    world.values.set(input.name, requirePrincipal(world, input.name).id);
    return;
  }
  const organization = world.realOrganizations.get(tenantId);
  if (organization === undefined)
    throw new Error(`${input.organization} is not a tenant of the real platform.`);
  const { client } = world.environment.platform;
  const principal =
    input.type === "user" ? await client.addUser(organization) : await client.addServiceAccount(organization);
  world.realPrincipals.set(principal.id, principal);
  world.principals.set(input.name, { id: principal.id, type: input.type, tenantId, token: "" });
  world.values.set(input.name, principal.id);
}

/** Grants a named principal a permission of its organisation (`mcp-gateway.use`, …). */
export async function grantScenarioPermission(
  world: GatewayWorld,
  name: string,
  permission: string,
): Promise<void> {
  const principal = requirePrincipal(world, name);
  if (!world.isRealPlatform) {
    await world.fakePlatform.grantPermission({ principalId: principal.id, permission });
    return;
  }
  const organization = world.realOrganizations.get(principal.tenantId);
  const realPrincipal = world.realPrincipals.get(principal.id);
  if (organization === undefined || realPrincipal === undefined)
    throw new Error(`${name} is not a principal of the real platform.`);
  await world.environment.platform.client.grantPermission(organization, realPrincipal, permission);
}
