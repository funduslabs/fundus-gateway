import type { PlatformSession } from "../platform/PlatformSession.ts";
import type { PlatformStack } from "./PlatformStack.ts";

/** A tenant of the real platform that a scenario created. */
export interface RealOrganization {
  readonly tenantId: string;
  /** The tenant's host with its port, sent as `Host`. */
  readonly host: string;
  /** The owner's signed-in session: it manages the tenant's users and their permissions. */
  readonly owner: PlatformSession;
}

/** A user of a tenant of the real platform, signed in. */
export interface RealUser {
  readonly id: string;
  readonly session: PlatformSession;
}

/** The client of the real platform of a run (`createRealPlatform`). */
export interface RealPlatform {
  readonly stack: PlatformStack;
  /** A new browser without cookies. */
  readonly newSession: () => PlatformSession;
  /** Creates a tenant with a signed-in owner, with the product `mcp-gateway` enabled or not. */
  readonly addOrganization: (isEnabled: boolean) => Promise<RealOrganization>;
  /** Enables or disables the product `mcp-gateway` for a tenant, as its operator does. */
  readonly setProductEnabled: (tenantId: string, isEnabled: boolean) => Promise<void>;
  /** Creates a user of the tenant and signs them in. */
  readonly addUser: (organization: RealOrganization) => Promise<RealUser>;
  /** Gives a user a permission of the tenant, as its owner does (`mcp-gateway.use`, …). */
  readonly grantPermission: (
    organization: RealOrganization,
    userId: string,
    permission: string,
  ) => Promise<void>;
}
