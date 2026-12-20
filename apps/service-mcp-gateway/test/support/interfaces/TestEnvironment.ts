import type {
  IFakePlatform,
  IPostgresEndpoint,
  IServiceDatabase,
  IStartedContainer,
  IValkeyEndpoint,
} from "@fundusstack/testing";
import type { GatewayContainer } from "./GatewayContainer.ts";
import type { StubContainer } from "./StubContainer.ts";
import type { AzureKeyVaultStub } from "../azureKeyVault/AzureKeyVaultStub.ts";
import type { TestVault } from "../vault/TestVault.ts";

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
  /** HashiCorp Vault in dev mode, set up for the gateway's Vault provider. */
  readonly vault: TestVault;
  /** The stub of Microsoft Entra ID and Azure Key Vault. */
  readonly azureKeyVault: AzureKeyVaultStub;
  /** The platform as the gateway sees it, with its own SpiceDB. */
  readonly fakePlatform: IFakePlatform;
  /** The stub MCP servers and OAuth authorization servers the scenarios start. */
  readonly stubs: StubContainer;
  /** The gateway under test. */
  readonly service: GatewayContainer;
  /** The metrics of the gateway under test, in the Prometheus text format. */
  readonly prometheusUrl: string;
  /** Folder of the run's files (configurations, logs). */
  readonly runDirectory: string;
}
