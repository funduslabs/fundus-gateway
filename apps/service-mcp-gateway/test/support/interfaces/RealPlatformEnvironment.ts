import type { IPostgresEndpoint } from "@fundusstack/testing-sdk/environment";
import type { GatewayContainer } from "./GatewayContainer.ts";
import type { PlatformStack } from "./PlatformStack.ts";
import type { RealPlatform } from "./RealPlatform.ts";

/** The real platform of a run and the gateway under test behind it, for the `@platform` scenarios. */
export interface RealPlatformEnvironment {
  readonly stack: PlatformStack;
  readonly client: RealPlatform;
  /** The gateway under test, the product `mcp-gateway` of the real platform. */
  readonly service: GatewayContainer;
  /** Its configuration, for a second replica. */
  readonly configFile: string;
  /** Its databases' endpoint: `url` connects to its database as the superuser. */
  readonly postgres: IPostgresEndpoint;
}
