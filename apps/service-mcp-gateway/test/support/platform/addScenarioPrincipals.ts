import type { GatewayWorld } from "../GatewayWorld.ts";
import { requireOrganization } from "../requireOrganization.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/** Input of `addScenarioOrganization`. */
export interface ScenarioOrganizationInput {
  /** The organisation's name in the scenario, remembered as `{name}` with its tenant id. */
  readonly name: string;
  readonly isEnabled: boolean;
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
    const organization = await world.environment.platform.client.addOrganization(input.isEnabled);
    world.realOrganizations.set(organization.tenantId, organization);
    world.organizations.set(input.name, { tenantId: organization.tenantId });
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
  if (world.isRealPlatform) await world.environment.platform.client.setProductEnabled(tenantId, isEnabled);
  else await world.fakePlatform.setProductEnabled(tenantId, isEnabled);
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
 * real platform, a user the owner creates and who signs in; service
 * accounts are not set up there yet.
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
  if (organization === undefined || input.type !== "user")
    throw new Error(`The real platform has no ${input.type} for ${input.name} yet.`);
  const user = await world.environment.platform.client.addUser(organization);
  world.realUsers.set(user.id, user);
  world.principals.set(input.name, { id: user.id, type: "user", tenantId, token: "" });
  world.values.set(input.name, user.id);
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
  if (organization === undefined) throw new Error(`${name} is not a principal of the real platform.`);
  await world.environment.platform.client.grantPermission(organization, principal.id, permission);
}
