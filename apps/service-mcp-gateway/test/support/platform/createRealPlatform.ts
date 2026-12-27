import { randomBytes } from "node:crypto";
import { waitForMail } from "@fundusstack/testing-sdk/environment";
import type { PlatformStack } from "../interfaces/PlatformStack.ts";
import type { RealOrganization, RealPlatform, RealPrincipal } from "../interfaces/RealPlatform.ts";
import { authorizeApplication, registerApplication } from "./authorizeApplication.ts";
import { createServiceAccount } from "./createServiceAccount.ts";
import { isPlatformDeletionConfirmed, startPlatformDeletion } from "./platformDeletion.ts";
import { PlatformSession } from "./PlatformSession.ts";
import { platformBaseHost } from "./platformBaseHost.ts";
import { platformOperatorEmail } from "./platformOperatorEmail.ts";
import { signInToPlatform } from "./signInToPlatform.ts";

/** The platform's API. */
const API = "/api/platform/v1";

/**
 * The client of the real platform of a run (`startPlatformStack`), with
 * which the steps of `@platform` scenarios set it up through its API alone
 * (06 Testing § 6.3 (1)): the operator, signed in once, creates a fresh tenant
 * per organisation with the product enabled or not; its owner accepts the
 * invitation; once the product is enabled, the owner subscribes the run's
 * webhook receiver to its events. The owner creates the tenant's users, who
 * sign in with the mailed code, and service accounts, and grants them
 * permissions; users authorize OAuth applications.
 */
export function createRealPlatform(stack: PlatformStack): RealPlatform {
  const baseHost = `${platformBaseHost}:${stack.publicPort}`;
  const newSession = (): PlatformSession => new PlatformSession(stack.publicPort);
  let operator: Promise<PlatformSession> | undefined;
  const operatorSession = (): Promise<PlatformSession> => {
    operator ??= signInOperator();
    return operator;
  };
  const signInOperator = async (): Promise<PlatformSession> => {
    const session = newSession();
    await signInToPlatform({
      session,
      mailpit: stack.mailpit,
      host: baseHost,
      email: platformOperatorEmail,
      principalType: "operator",
    });
    return session;
  };
  const setProductEnabled = async (tenantId: string, isEnabled: boolean): Promise<void> => {
    const session = await operatorSession();
    const path = `${API}/tenants/${tenantId}/products/mcp-gateway`;
    const current = await session.send({ host: baseHost, method: "GET", path });
    await session.expect({
      host: baseHost,
      method: "PATCH",
      path,
      headers: { "if-match": current.headers["etag"] ?? "" },
      body: JSON.stringify({ data: { type: "products", id: "mcp-gateway", attributes: { isEnabled } } }),
      status: 200,
    });
  };
  // The tenants whose owner subscribed the webhook receiver, which only an enabled product's events allow.
  const subscribed = new Set<string>();
  const enable = async (organization: RealOrganization): Promise<void> => {
    await setProductEnabled(organization.tenantId, true);
    if (subscribed.has(organization.tenantId)) return;
    subscribed.add(organization.tenantId);
    await subscribeToProductEvents(organization, stack.webhookReceiver.url);
  };
  return {
    stack,
    newSession,
    setProductEnabled: async (organization, isEnabled) => {
      if (isEnabled) await enable(organization);
      else await setProductEnabled(organization.tenantId, false);
    },
    addOrganization: async (isEnabled, address) => {
      const access = { stack, baseHost, newSession, ...(address === undefined ? {} : { address }) };
      const organization = await createTenant(await operatorSession(), access);
      if (isEnabled) await enable(organization);
      return organization;
    },
    startDeletion: async (tenantId, what) =>
      startPlatformDeletion({ operator: await operatorSession(), baseHost, tenantId }, what),
    isDeletionConfirmed: async (tenantId, what) =>
      isPlatformDeletionConfirmed({ operator: await operatorSession(), baseHost, tenantId }, what),
    addUser: (organization) => createUser(organization, { stack, newSession }),
    addServiceAccount: (organization) => createServiceAccount(organization, newSession),
    registerApplication: (organization) => registerApplication(organization, newSession()),
    authorizeApplication: (organization, user, clientId) =>
      authorizeApplication({ organization, user, client: newSession(), clientId }),
    grantPermission: async (organization, principal, permission) => {
      const collection = principal.type === "user" ? "users" : "service-accounts";
      await organization.owner.expect({
        host: organization.host,
        method: "POST",
        path: `${API}/organization/${collection}/${principal.id}/relationships/permissions`,
        body: JSON.stringify({ data: [{ type: "permissions", id: permission }] }),
        status: 204,
      });
    },
  };
}

/** What creating tenants and users needs of the platform. */
interface PlatformAccess {
  readonly stack: PlatformStack;
  readonly baseHost?: string;
  readonly newSession: () => PlatformSession;
  /** Where a new tenant is, without its port, instead of below the base domain; its first label gets the slug. */
  readonly address?: string;
}

/** Creates a tenant without MFA and accepts its owner's invitation: the owner's session is signed in. */
async function createTenant(operator: PlatformSession, access: PlatformAccess): Promise<RealOrganization> {
  const slug = `t${randomBytes(6).toString("hex")}`;
  const ownerEmail = `owner@${slug}.test`;
  const created = await operator.expect<{ data: { id: string; attributes: { host: string } } }>({
    host: access.baseHost ?? "",
    method: "POST",
    path: `${API}/tenants`,
    body: JSON.stringify({
      data: {
        type: "tenants",
        attributes: {
          name: slug,
          slug,
          ownerEmail,
          ...(access.address === undefined
            ? {}
            : { host: `${slug}-${access.address}:${access.stack.publicPort}` }),
          settings: { security: { isMfaRequired: false } },
        },
      },
    }),
    status: 201,
  });
  const { host } = created.data.attributes;
  const mail = await waitForMail({
    mailpit: access.stack.mailpit,
    to: ownerEmail,
    subject: `You are invited to ${slug}`,
  });
  const token = /token=([\w-]+)/u.exec(mail.text)?.[1];
  if (token === undefined) throw new Error(`The invitation to ${ownerEmail} has no token:\n${mail.text}`);
  const owner = access.newSession();
  await owner.expect({
    host,
    method: "POST",
    path: `${API}/auth/invitation-acceptances`,
    body: JSON.stringify({
      data: { type: "invitation-acceptances", attributes: { token, displayName: "Owner" } },
    }),
    status: 201,
  });
  return { tenantId: created.data.id, host, owner };
}

/** The owner subscribes a webhook endpoint to every event of the product `mcp-gateway`. */
async function subscribeToProductEvents(organization: RealOrganization, url: string): Promise<void> {
  await organization.owner.expect({
    host: organization.host,
    method: "POST",
    path: `${API}/webhook-subscriptions`,
    body: JSON.stringify({
      data: { type: "webhook-subscriptions", attributes: { url, eventTypes: ["mcp-gateway.*"] } },
    }),
    status: 201,
  });
}

/** Creates a user of the tenant and signs them in with the mailed code. */
async function createUser(organization: RealOrganization, access: PlatformAccess): Promise<RealPrincipal> {
  const email = `user-${randomBytes(6).toString("hex")}@${organization.host.split(":")[0] ?? ""}`;
  const created = await organization.owner.expect<{ data: { id: string } }>({
    host: organization.host,
    method: "POST",
    path: `${API}/organization/users`,
    body: JSON.stringify({ data: { type: "users", attributes: { email, displayName: email } } }),
    status: 201,
  });
  const session = access.newSession();
  await signInToPlatform({ session, mailpit: access.stack.mailpit, host: organization.host, email });
  return {
    id: created.data.id,
    type: "user",
    session,
    headersOf: (host, method) => session.headersOf(host, method),
  };
}
