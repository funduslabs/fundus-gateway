import type {
  IFakePlatform,
  IFakeSecretProvider,
  IPostgresEndpoint,
  IServiceDatabase,
  IStartedContainer,
  IValkeyEndpoint,
  IVaultEndpoint,
} from "@fundusstack/testing";
import type { GatewayContainer } from "./GatewayContainer.ts";
import type { StartedNetwork } from "testcontainers";
import type { RealPlatformEnvironment } from "./RealPlatformEnvironment.ts";
import type { StubContainer } from "./StubContainer.ts";

/**
 * Everything one Cucumber process starts once: the containers, the fake
 * platform and the gateway container.
 */
export interface TestEnvironment {
  /** PostgreSQL with the gateway's database and roles. */
  readonly postgres: IPostgresEndpoint;
  /** The erasure journal's database and roles, in the same PostgreSQL. */
  readonly journal: IServiceDatabase;
  /** Valkey for the shared `Idempotency-Key` records. */
  readonly valkey: IValkeyEndpoint;
  /** The containers, stopped at the end of the run. */
  readonly containers: readonly IStartedContainer<unknown>["container"][];
  /** HashiCorp Vault in dev mode, whose transit engine holds the master key of some gateways. */
  readonly vault: IVaultEndpoint;
  /** The fake secret provider of the gateways, holding `testSecrets` for every organisation. */
  readonly secretProvider: IFakeSecretProvider;
  /** The platform as the gateway sees it, with its own SpiceDB. */
  readonly fakePlatform: IFakePlatform;
  /** The stub MCP servers and OAuth authorization servers the scenarios start. */
  readonly stubs: StubContainer;
  /** The gateway under test. */
  readonly service: GatewayContainer;
  /** The run's network of the real platform. */
  readonly network: StartedNetwork;
  /** The real platform and the gateway behind it, for the scenarios tagged `@platform`. */
  readonly platform: RealPlatformEnvironment;
  /** The metrics of the gateway under test, in the Prometheus text format. */
  readonly prometheusUrl: string;
  /** Folder of the run's files (configurations, logs). */
  readonly runDirectory: string;
}
