import type {
  FakePlatform,
  PostgresEndpoint,
  ServiceDatabase,
  ServiceProcess,
  StartedContainer,
  ValkeyEndpoint,
} from "@funduslabs/testing";
import type { AzureKeyVaultStub } from "../azureKeyVault/AzureKeyVaultStub.ts";
import type { TestVault } from "../vault/TestVault.ts";

/**
 * Everything one Cucumber process starts once: the containers, the fake
 * platform and the gateway as a real process.
 */
export interface TestEnvironment {
  /** PostgreSQL with the gateway's database and roles. */
  readonly postgres: PostgresEndpoint;
  /** The erasure journal's database and roles, in the same PostgreSQL. */
  readonly journal: ServiceDatabase;
  /** Valkey for the shared `Idempotency-Key` records. */
  readonly valkey: ValkeyEndpoint;
  /** The containers, stopped at the end of the run. */
  readonly containers: readonly StartedContainer<unknown>["container"][];
  /** HashiCorp Vault in dev mode, set up for the gateway's Vault provider. */
  readonly vault: TestVault;
  /** The stub of Microsoft Entra ID and Azure Key Vault. */
  readonly azureKeyVault: AzureKeyVaultStub;
  /** The platform as the gateway sees it, with its own SpiceDB. */
  readonly fakePlatform: FakePlatform;
  /** The gateway under test. */
  readonly service: ServiceProcess;
  /** The metrics of the gateway under test, in the Prometheus text format. */
  readonly prometheusUrl: string;
  /** Folder of the run's files (configurations, logs). */
  readonly runDirectory: string;
  /** Folder where the service processes write V8 coverage. */
  readonly v8CoverageDirectory: string;
}
