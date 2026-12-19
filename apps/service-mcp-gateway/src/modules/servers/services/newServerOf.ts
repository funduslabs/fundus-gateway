import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { INewServer } from "../interfaces/INewServer.ts";
import type { IRegisterServerArgs } from "../interfaces/IRegisterServerArgs.ts";

/**
 * The row of a new server: `pending_approval` once its tools were discovered, `discovery_pending` with the next step
 * otherwise.
 *
 * @param args - The server's ID, the registration and the discovery.
 * @param principal - The registering principal.
 * @returns The row to insert.
 */
export function newServerOf(args: IRegisterServerArgs, principal: ICallerPrincipal): INewServer {
  const { registration, discovery } = args;
  const { oauth, template } = registration;
  return {
    id: args.serverId,
    name: registration.name,
    description: registration.description,
    url: registration.url,
    prefix: registration.prefix,
    ownerType: registration.owner.type,
    ownerId: registration.owner.id,
    credentialMode: registration.credentialMode,
    oauthIssuer: oauth === null ? null : oauth.issuer,
    oauthScopes: oauth?.scopes ? [...oauth.scopes] : null,
    ...(discovery.kind === "discovered"
      ? { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() }
      : { status: "discovery_pending", discoveryNextStep: discovery.nextStep, discoveredAt: null }),
    templateId: template === undefined ? null : template.id,
    templateVersion: template === undefined ? null : template.version,
    registeredByType: principal.type,
    registeredById: principal.id,
  };
}
