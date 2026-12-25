import type { DemoServiceKey } from "../platform/createDemoServiceKey.ts";
import type { PlatformTls } from "./PlatformTls.ts";

/** The ports of the real platform of a run, each the same in its container and on the test machine. */
export interface PlatformPorts {
  /** `service-platform`: its public and internal address, with mutual TLS. */
  readonly platform: number;
  /** `service-gateway`'s public port: every request of a scenario goes there. */
  readonly public: number;
  /** `service-gateway`'s way out, through which the platform calls URLs of tenants. */
  readonly wayOut: number;
}

/** Input of `writePlatformConfigs`: where the real platform's services find each other on the run's network. */
export interface PlatformConfigInput {
  readonly ports: PlatformPorts;
  /** The platform's database: the URLs of its application and owner roles on the run's network. */
  readonly database: { readonly url: string; readonly ownerUrl: string };
  /** SpiceDB on the run's network. */
  readonly spiceDb: { readonly url: string; readonly presharedKey: string };
  /** The URL of the SMTP mail service on the run's network, which hands every mail to Mailpit. */
  readonly mailServiceUrl: string;
  /** Valkey on the run's network. */
  readonly valkeyUrl: string;
  readonly tls: PlatformTls;
  /** The public key of the service for demos. */
  readonly demoServiceJwk: DemoServiceKey["publicJwk"];
  /** The platform's master key file. */
  readonly masterKeyFile: string;
  /** Folder of the run's files. */
  readonly directory: string;
}
