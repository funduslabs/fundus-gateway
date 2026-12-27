import type { DemoServiceKey } from "../platform/createDemoServiceKey.ts";
import type { IMailpitEndpoint, ISpiceDbEndpoint } from "@fundusstack/testing-sdk/environment";
import type { PlatformTls } from "./PlatformTls.ts";
import type { WebhookReceiver } from "./WebhookReceiver.ts";

/** The real platform of a run (`startPlatformStack`): its services and data stores on the run's network. */
export interface PlatformStack {
  /** `service-gateway`'s public port on 127.0.0.1; requests name the tenant in `Host`. */
  readonly publicPort: number;
  /** `service-platform`'s port on the run's network, where its internal address `platform:<port>` is. */
  readonly platformPort: number;
  /** The internal authority's files of the platform's services and of the gateway under test. */
  readonly tls: PlatformTls;
  /** The key of the service for demos (`createDemoService`). */
  readonly demoServiceKey: DemoServiceKey;
  /** The platform's SpiceDB, which answers every permission check. */
  readonly spiceDb: ISpiceDbEndpoint;
  /** Mailpit, where the platform's sign-in codes and invitations arrive. */
  readonly mailpit: IMailpitEndpoint;
  /** The endpoint every tenant subscribes to the product's events. */
  readonly webhookReceiver: WebhookReceiver;
  /** The log of `service-platform`. */
  readonly platformLogFile: string;
  readonly stop: () => Promise<void>;
}
