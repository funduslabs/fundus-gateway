import type { IFakePlatform } from "@fundusstack/testing-sdk/fakes";
import type {
  IPostgresEndpoint,
  IServiceDatabase,
  IValkeyEndpoint,
} from "@fundusstack/testing-sdk/environment";
import type { TlsFiles } from "./TlsSetup.ts";
import type { UnreachableDependency } from "./UnreachableDependency.ts";

/** What `writeTestConfig` needs to write a `fundus.config.yaml` for a gateway container. */
export interface TestConfigInput {
  /** Mutual TLS: the gateway's files (`http.tls`) and the platform's internal address (`platform.internalUrl`). */
  readonly tls?: { readonly files: TlsFiles; readonly internalUrl?: string };
  /** `platform.callerTokenCacheSize`, else the default. */
  readonly callerTokenCacheSize?: number;
  /** PostgreSQL with the gateway's database and roles. */
  readonly postgres: IPostgresEndpoint;
  /** The erasure journal's database and roles, in the same PostgreSQL. */
  readonly journal: IServiceDatabase;
  /** Valkey of the run. */
  readonly valkey: IValkeyEndpoint;
  /** The fake platform the gateway verifies JWTs with. */
  readonly fakePlatform: IFakePlatform;
  /** The platform's `baseUrl` when it is not the fake platform's: the real platform's base domain. */
  readonly platformBaseUrl?: string;
  /** `platform.demos.baseUrl`; no domain of their own for demos when absent. */
  readonly demosBaseUrl?: string;
  /** Folder the file is written to. */
  readonly directory: string;
  /** Name of the file without extension; `fundus.config` when absent. */
  readonly name?: string;
  /** Another Valkey URL, e.g. a malformed one. */
  readonly valkeyUrl?: string;
  /** Another database URL, e.g. a malformed one. */
  readonly databaseUrl?: string;
  /** Settings of `database` next to its URLs, e.g. a small pool. */
  readonly database?: Readonly<Record<string, unknown>>;
  /** `wayOut.url` instead of the stub way out's. */
  readonly wayOutUrl?: string;
  /** Settings of `upstream`, e.g. an invalid limit. */
  readonly upstream?: Readonly<Record<string, unknown>>;
  /** Settings of `definitionChecks`, next to the test's interval, poll and lease, e.g. a longer poll. */
  readonly definitionChecks?: Readonly<Record<string, unknown>>;
  /** Settings added to the gateway's section as they are, e.g. a removed one. */
  readonly extraSettings?: Readonly<Record<string, unknown>>;
  /**
   * The master key of the data keys: key files of the test master keys
   * (`keyIds`, `active` among them), a `transit` section as it is, or `null`
   * for none, which the gateway refuses to start with. The key file of `k1` when absent.
   */
  readonly keyManagement?:
    | { readonly type: "file"; readonly active: string; readonly keyIds: readonly string[] }
    | { readonly type: "transit"; readonly [setting: string]: unknown }
    | null;
  /** `null` leaves out `connections.encryptionKeys`, the key ring that only decrypts tokens from before data keys. */
  readonly connections?: null;
  /** The catalog templates to write as files; the test templates when absent. */
  readonly templates?: readonly unknown[];
  /** Writes no `telemetry` section, so the gateway serves `/metrics` where its defaults say. */
  readonly defaultTelemetry?: boolean;
  /** Settings of `audit.reidentification`, next to the test's sweep interval, e.g. `restoredAt`. */
  readonly reidentification?: Readonly<Record<string, unknown>>;
  /** A dependency the process is pointed away from, for a replica that shows its outage. */
  readonly unreachable?: UnreachableDependency;
}
