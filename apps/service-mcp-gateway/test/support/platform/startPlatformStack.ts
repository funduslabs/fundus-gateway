import {
  findFreePort,
  postgresUrl,
  startMailpit,
  startPostgres,
  startServiceContainer,
  startSpiceDb,
  startValkey,
} from "@fundusstack/testing-sdk/environment";
import type { StartedNetwork } from "testcontainers";
import type { PlatformStack } from "../interfaces/PlatformStack.ts";
import type { TlsFiles } from "../interfaces/TlsSetup.ts";
import { writeMasterKeyFiles } from "../service/writeMasterKeyFiles.ts";
import { createDemoServiceKey } from "./createDemoServiceKey.ts";
import { createPlatformTls } from "./createPlatformTls.ts";
import { platformImages } from "./platformImages.ts";
import { startSmtpMail } from "./startSmtpMail.ts";
import { startWebhookReceiver } from "./startWebhookReceiver.ts";
import { writePlatformConfigs } from "./writePlatformConfigs.ts";

/** Input of `startPlatformStack`: the run's network and folder. */
export interface PlatformStackInput {
  readonly network: StartedNetwork;
  readonly runDirectory: string;
}

/**
 * Starts the real platform of a run on its network (06 Testing § 6.3 (7)):
 * SpiceDB in memory, Mailpit behind the SMTP mail service
 * (`startSmtpMail`), PostgreSQL and Valkey of its own, a
 * recording webhook endpoint (`startWebhookReceiver`), the
 * published images of `service-platform` and `service-gateway` in front of
 * it, with mutual TLS of one internal authority (`createPlatformTls`), as
 * the Compose bundle runs them. The run's data stores stay off the network:
 * connecting a running container to a second network can cut its published
 * port on Colima.
 * The gateway under test joins it as `mcp-gateway`, with `tls.mcpGateway`.
 */
export async function startPlatformStack(input: PlatformStackInput): Promise<PlatformStack> {
  const { network, runDirectory } = input;
  const [postgres, valkey, spiceDb, mailpit, webhookReceiver, tls, ports] = await Promise.all([
    startPostgres({ database: "platform", network }),
    startValkey({ network }),
    startSpiceDb({ network }),
    startMailpit({ network }),
    startWebhookReceiver(network),
    createPlatformTls(runDirectory),
    Promise.all([findFreePort(), findFreePort(), findFreePort()]),
  ]);
  const [platformPort, publicPort, wayOutPort] = ports;
  const smtpMail = await startSmtpMail({ network, runDirectory, mailpit: mailpit.endpoint });
  const database = postgres.endpoint;
  const onNetwork = { host: "postgres", port: 5432, ...database.network, database: database.database };
  const masterKeyFile = writeMasterKeyFiles(runDirectory, ["k1"])["k1"] ?? "";
  const valkeyUrl = valkey.endpoint.networkUrl ?? "";
  const demoServiceKey = createDemoServiceKey();
  const configs = writePlatformConfigs({
    ports: { platform: platformPort, public: publicPort, wayOut: wayOutPort },
    database: {
      url: postgresUrl({ endpoint: onNetwork, role: database.application }),
      ownerUrl: postgresUrl({ endpoint: onNetwork, role: database.owner }),
    },
    spiceDb: { url: spiceDb.endpoint.networkUrl ?? "", presharedKey: spiceDb.endpoint.presharedKey },
    mailServiceUrl: smtpMail.url,
    valkeyUrl,
    tls,
    demoServiceJwk: demoServiceKey.publicJwk,
    masterKeyFile,
    directory: runDirectory,
  });
  const images = platformImages();
  const platform = await startServiceContainer({
    image: images.platform,
    network,
    port: platformPort,
    environment: environmentOf(configs.platform, tls.platform),
    files: [configs.platform, masterKeyFile, ...filesOf(tls.platform)],
    runDirectory,
    name: "platform",
    isTls: true,
    livenessPath: "/api/platform/v1/health/live",
  });
  const gateway = await startServiceContainer({
    image: images.gateway,
    network,
    port: publicPort,
    extraPorts: [wayOutPort],
    environment: environmentOf(configs.gateway, tls.gateway),
    files: [configs.gateway, ...filesOf(tls.gateway)],
    runDirectory,
    name: "gateway",
  });
  return {
    publicPort,
    platformPort,
    tls,
    demoServiceKey,
    spiceDb: spiceDb.endpoint,
    mailpit: mailpit.endpoint,
    webhookReceiver,
    platformLogFile: platform.logFile,
    stop: async () => {
      await Promise.allSettled([gateway.stop(), platform.stop(), webhookReceiver.stop(), smtpMail.stop()]);
      await Promise.allSettled(
        [spiceDb, mailpit, postgres, valkey].map((started) => started.container.stop()),
      );
    },
  };
}

/** The environment of a service: its configuration and the internal authority for its outgoing calls. */
function environmentOf(configFile: string, tls: TlsFiles): Record<string, string> {
  return { FUNDUS_CONFIG: configFile, NODE_EXTRA_CA_CERTS: tls.authorityFile };
}

/** The TLS files of a service, copied into its container. */
function filesOf(tls: TlsFiles): string[] {
  return [tls.certificateFile, tls.privateKeyFile, tls.authorityFile];
}
