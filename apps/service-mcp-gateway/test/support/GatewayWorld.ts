import { World } from "@cucumber/cucumber";
import type {
  FakeOrganization,
  FakePlatform,
  FakePlatformWorld,
  FakePrincipal,
  HttpExchange,
  ServiceProcess,
} from "@funduslabs/testing";
import type { StubMcpServer } from "@funduslabs/mcp-gateway-upstream/testing";
import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";
import { testEnvironment } from "./testEnvironment.ts";

/**
 * The world of one scenario: what it sent and received, the values it
 * remembered, the organisations and principals it created at the fake
 * platform, the stub MCP servers and the extra gateway processes it started. Cucumber requires
 * a class for it.
 */
export class GatewayWorld extends World implements FakePlatformWorld {
  /** Every exchange of the scenario, oldest first. */
  exchanges: HttpExchange[] = [];
  /** Remembered values, used as `{name}` in paths, headers and bodies. */
  values = new Map<string, string>();
  /** Requests started in the background. */
  backgroundRequests: Promise<HttpExchange>[] = [];
  /** The organisations of the scenario by name. */
  readonly organizations = new Map<string, FakeOrganization>();
  /** The principals of the scenario by name. */
  readonly principals = new Map<string, FakePrincipal>();
  /** Gateway processes the scenario started besides the shared one; stopped after it. */
  readonly replicas: ServiceProcess[] = [];
  /** The log of a gateway process that did not start, with the reason it gave. */
  failedStart: string | undefined;
  /** The stub MCP servers of the scenario by name; closed after it. */
  readonly mcpServers = new Map<string, StubMcpServer>();
  /** The gateway process the scenario's direct requests go to: the shared one unless a step started another. */
  target: ServiceProcess | undefined;

  /** The environment of the run. */
  get environment(): TestEnvironment {
    return testEnvironment.require();
  }

  /** The fake platform of the run. */
  get fakePlatform(): FakePlatform {
    return this.environment.fakePlatform;
  }
}
