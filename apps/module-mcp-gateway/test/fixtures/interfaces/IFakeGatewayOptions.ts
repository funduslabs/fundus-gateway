import type { IServerCredentials, ITour } from "@fundusstack/mcp-gateway-sdk";

/** The options of `fakeGateway`. */
export interface IFakeGatewayOptions {
  /**
   * Whether the registering session holds `approve_servers`: then the
   * service approves a registration at once, by its requester.
   */
  readonly registrantMayApprove?: boolean;
  /**
   * Virtual servers per page of the catalog, read before the filters as
   * the service does, so a filtered page can be empty with a next one; all on one page when left out.
   */
  readonly catalogPageSize?: number;
  /** The credentials servers have at the start, over those of a server without any. */
  readonly credentials?: readonly (Partial<IServerCredentials> & Pick<IServerCredentials, "id" | "mode">)[];
  /** How far the session got in the guided tour at the start; it never started it by default. */
  readonly tour?: Omit<ITour, "id">;
  /** Whom the gateway answers as; the test user by default. */
  readonly caller?: string;
}
