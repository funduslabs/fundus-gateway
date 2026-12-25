import type { PlatformDeletion } from "../platform/platformDeletion.ts";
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

/** A user or service account of a tenant of the real platform, with its credentials. */
export interface RealPrincipal {
  readonly id: string;
  readonly type: "user" | "service_account";
  /** A user's signed-in session; a service account has none. */
  readonly session?: PlatformSession;
  /** The headers that make a request one of the principal: a signed-in session's, or its access token. */
  readonly headersOf: (host: string, method: string) => Record<string, string>;
}

/** The client of the real platform of a run (`createRealPlatform`). */
export interface RealPlatform {
  readonly stack: PlatformStack;
  /** A new browser without cookies. */
  readonly newSession: () => PlatformSession;
  /**
   * Creates a tenant with a signed-in owner, with the product `mcp-gateway` enabled or not, below the base domain or at
   * another `address` (a host name without a port).
   */
  readonly addOrganization: (isEnabled: boolean, address?: string) => Promise<RealOrganization>;
  /**
   * Enables or disables the product `mcp-gateway` for a tenant, as its
   * operator does; the first enabling subscribes the run's webhook receiver.
   */
  readonly setProductEnabled: (organization: RealOrganization, isEnabled: boolean) => Promise<void>;
  /** Starts the final deletion of a tenant or of the product's data, as its operator does. */
  readonly startDeletion: (tenantId: string, what: PlatformDeletion) => Promise<void>;
  /** Whether the gateway confirmed a started final deletion. */
  readonly isDeletionConfirmed: (tenantId: string, what: PlatformDeletion) => Promise<boolean>;
  /** Creates a user of the tenant and signs them in. */
  readonly addUser: (organization: RealOrganization) => Promise<RealPrincipal>;
  /** Creates a service account of the tenant with an access token for the product `mcp-gateway`. */
  readonly addServiceAccount: (organization: RealOrganization) => Promise<RealPrincipal>;
  /** Registers an OAuth application at the tenant, as an MCP client does; returns its `client_id`. */
  readonly registerApplication: (organization: RealOrganization) => Promise<string>;
  /** A user authorizes an application for the product; returns the OAuth access token (`foat_…`). */
  readonly authorizeApplication: (
    organization: RealOrganization,
    user: PlatformSession,
    clientId: string,
  ) => Promise<string>;
  /** Gives a principal a permission of the tenant, as its owner does (`mcp-gateway.use`, …). */
  readonly grantPermission: (
    organization: RealOrganization,
    principal: RealPrincipal,
    permission: string,
  ) => Promise<void>;
}
