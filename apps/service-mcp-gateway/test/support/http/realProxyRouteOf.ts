import type { GatewayWorld } from "../GatewayWorld.ts";
import type { RealOrganization, RealPrincipal } from "../interfaces/RealPlatform.ts";
import { createDemoService, type DemoPerson } from "../platform/createDemoService.ts";
import { requirePrincipal } from "../requirePrincipal.ts";
import { forwardedHeadersOf } from "./forwardedHeadersOf.ts";
import type { ProxyRoute, ProxyRouteInput } from "./proxyRouteOf.ts";
import { sendOverTls } from "./sendOverTls.ts";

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
  if (organization !== undefined && world.inventedPeople.has(principal.id))
    return fillingRouteOf(world, { id: principal.id, tenantId: principal.tenantId }, organization.host);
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

/**
 * How the service for demos calls the gateway in the name of an invented person while it fills a demo: straight at its
 * internal address over mutual TLS, with the person's JWT and the demo's address in the forwarded headers.
 */
async function fillingRouteOf(world: GatewayWorld, person: DemoPerson, host: string): Promise<ProxyRoute> {
  const { service, stack } = world.environment.platform;
  world.values.set("tenantOrigin", `https://${host}`);
  const token = await createDemoService(stack).tokenOf(person, "mcp-gateway");
  return {
    port: service.port,
    host: "mcp-gateway",
    headers: {
      authorization: `Bearer ${token}`,
      ...forwardedHeadersOf(world.fakePlatform, `https://${host}`),
    },
    send: (request, holdBack) =>
      sendOverTls({
        ...request,
        client: stack.tls.gateway,
        servername: "mcp-gateway",
        ...(holdBack === undefined ? {} : { holdBack }),
      }),
  };
}
