import { World } from "@cucumber/cucumber";
import type {
  IFakeOrganization,
  IFakePlatform,
  IFakePlatformWorld,
  IFakePrincipal,
  IHttpExchange,
} from "@fundusstack/testing";
import type { StubTool } from "./stubs/servers/interfaces/StubTool.ts";
import type { AuthorizationServerStub } from "./interfaces/AuthorizationServerStub.ts";
import type { McpServerStub } from "./interfaces/McpServerStub.ts";
import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";
import type { GatewayContainer } from "./interfaces/GatewayContainer.ts";
import type { InternalPlatform } from "./interfaces/InternalPlatform.ts";
import type { TlsClient } from "./interfaces/TlsClient.ts";
import type { TlsSetup } from "./interfaces/TlsSetup.ts";
import { testEnvironment } from "./testEnvironment.ts";

/**
 * The world of one scenario: what it sent and received, the values it
 * remembered, the organisations and principals it created at the fake
 * platform, the stub MCP servers and OAuth authorization servers and the
 * extra gateway containers it started. Cucumber requires
 * a class for it.
 */
export class GatewayWorld extends World implements IFakePlatformWorld {
  /** Every exchange of the scenario, oldest first. */
  exchanges: IHttpExchange[] = [];
  /** Remembered values, used as `{name}` in paths, headers and bodies. */
  values = new Map<string, string>();
  /** Requests started in the background. */
  backgroundRequests: Promise<IHttpExchange>[] = [];
  /** MCP calls started in the background: aborting one is its client going away; `done` settles with it. */
  readonly backgroundCalls: { readonly client: AbortController; readonly done: Promise<void> }[] = [];
  /** When the response of the last MCP message through the proxy began, sent its first event and ended, in ms after it was sent. */
  lastTiming:
    | {
        readonly headersAfterMs: number;
        readonly firstEventAfterMs: number | undefined;
        readonly endedAfterMs: number;
      }
    | undefined;
  /** The organisations of the scenario by name. */
  readonly organizations = new Map<string, IFakeOrganization>();
  /** The principals of the scenario by name. */
  readonly principals = new Map<string, IFakePrincipal>();
  /** Gateway containers the scenario started besides the shared one; stopped after it. */
  readonly replicas: GatewayContainer[] = [];
  /** The log of a gateway container that did not start, with the reason it gave. */
  failedStart: string | undefined;
  /** The stub MCP servers of the scenario by name; closed after it. */
  readonly mcpServers = new Map<string, McpServerStub>();
  /** The stub OAuth authorization servers of the scenario by name; closed after it. */
  readonly authorizationServers = new Map<string, AuthorizationServerStub>();
  /** The tools each stub MCP server serves now, by its name. */
  readonly mcpServerTools = new Map<string, readonly StubTool[]>();
  /** Whether the fake platform's proxy forwards to a gateway of the scenario instead of the shared one. */
  proxiedToReplica = false;
  /** The gateway container the scenario's direct requests go to: the shared one unless a step started another. */
  target: GatewayContainer | undefined;
  /** The internal authority of a scenario whose gateway serves mutual TLS. */
  tls: TlsSetup | undefined;
  /** How requests reach `target` when it serves mutual TLS; plain HTTP when absent. */
  tlsClient: TlsClient | undefined;
  /** The platform's internal address of the scenario, if it has one; closed after it. */
  internalPlatform: InternalPlatform | undefined;
  /** The secret provider's internal address of the scenario, if it has one; closed after it. */
  internalSecretProvider: InternalPlatform | undefined;

  /** The environment of the run. */
  get environment(): TestEnvironment {
    return testEnvironment.require();
  }

  /** The fake platform of the run. */
  get fakePlatform(): IFakePlatform {
    return this.environment.fakePlatform;
  }

  /**
   * Adds an exchange to `exchanges`, as the steps of `@fundusstack/testing` record theirs.
   *
   * @param exchange - The request and the response it got.
   */
  recordExchange(exchange: IHttpExchange): void {
    this.exchanges.push(exchange);
  }
}
