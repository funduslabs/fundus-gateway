import type { GatewayWorld } from "../GatewayWorld.ts";
import type { RealOrganization, RealPrincipal } from "../interfaces/RealPlatform.ts";
import { requirePrincipal } from "../requirePrincipal.ts";
import type { ProxyRoute, ProxyRouteInput } from "./proxyRouteOf.ts";

/**
 * How a principal calls the gateway through the real platform
 * (`@platform`): `service-gateway` at the tenant's host, with a user's
 * signed-in session or a service account's access token. Through an
 * application, the user authorizes it once per scenario (the application
 * registers itself first, remembered as `{application}` with its
 * `client_id`), and the call carries its OAuth access token.
 */
export async function realProxyRouteOf(world: GatewayWorld, input: ProxyRouteInput): Promise<ProxyRoute> {
  const principal = requirePrincipal(world, input.name);
  const realPrincipal = world.realPrincipals.get(principal.id);
  const organization = world.realOrganizations.get(principal.tenantId);
  if (realPrincipal === undefined || organization === undefined)
    throw new Error(`${input.name} is not a principal of the real platform.`);
  world.values.set("tenantOrigin", `https://${organization.host}`);
  const headers = realPrincipal.headersOf(organization.host, input.method);
  if (input.application !== undefined) {
    delete headers["cookie"];
    delete headers["origin"];
    const token = await applicationTokenOf(world, {
      organization,
      realPrincipal,
      application: input.application,
    });
    headers["authorization"] = `Bearer ${token}`;
  }
  return { port: world.environment.platform.stack.publicPort, host: organization.host, headers };
}

/** What `applicationTokenOf` needs. */
interface ApplicationTokenInput {
  readonly organization: RealOrganization;
  readonly realPrincipal: RealPrincipal;
  /** The application's name in the scenario. */
  readonly application: string;
}

/** The user's OAuth access token for a named application, registered and authorized on first use. */
async function applicationTokenOf(world: GatewayWorld, input: ApplicationTokenInput): Promise<string> {
  const { client } = world.environment.platform;
  const { organization, realPrincipal, application } = input;
  if (realPrincipal.session === undefined) throw new Error("Only users act through an application.");
  const key = `${realPrincipal.id} ${application}`;
  const known = world.realApplicationTokens.get(key);
  if (known !== undefined) return known;
  let clientId = world.realApplications.get(application);
  if (clientId === undefined) {
    clientId = await client.registerApplication(organization);
    world.realApplications.set(application, clientId);
    world.values.set(application, clientId);
  }
  const token = await client.authorizeApplication(organization, realPrincipal.session, clientId);
  world.realApplicationTokens.set(key, token);
  return token;
}
