import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { testClientSecret } from "../testClientSecret.ts";
import { testMailSigningSecret } from "../testMailSigningSecret.ts";
import { testWebhookSecret } from "../testWebhookSecret.ts";
import { gatewayPorts } from "../service/gatewayPorts.ts";
import type { PlatformConfigInput } from "../interfaces/PlatformConfigInput.ts";
import { demoBaseHost } from "./demoBaseHost.ts";
import { platformBaseHost } from "./platformBaseHost.ts";
import { platformOperatorEmail } from "./platformOperatorEmail.ts";

/** Every private network: the run's Docker network, and the bridge the test machine's requests arrive over. */
const PRIVATE_NETWORKS = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "127.0.0.1", "::1"];

/** The events of every tenant the gateway subscribes to, as the Compose bundle's `internalSubscribers`. */
const SUBSCRIBED_EVENTS = [
  "platform.user.*",
  "platform.tenant.updated",
  "platform.tenant.purge_due",
  "platform.product.*",
  "platform.secret.updated",
  "platform.secret.deleted",
  "platform.secret_binding.deleted",
  "platform.secret_source.updated",
];

/** Where the gateway under test listens on the run's network (`mcp-gateway`, its forwarder's name). */
const MCP_GATEWAY_ORIGIN = `https://mcp-gateway:${gatewayPorts.http}`;

/**
 * Writes the `fundus.config.yaml` of the real platform and the one of its
 * `service-gateway`, as the Compose bundle has them: the platform in
 * operator mode (`platformOperatorEmail`) on the base domain
 * `platformBaseHost` at the public port, with mutual TLS on its internal
 * address `platform:<port>`, SpiceDB, the SMTP mail service (which hands
 * every mail to Mailpit), PostgreSQL and Valkey of the run, the gateway
 * under test as the product `mcp-gateway` at `https://mcp-gateway` with the test client and webhook secrets, and short
 * durations; `service-gateway` in front of it on the public port, with its
 * way out. Returns both files' paths.
 */
export function writePlatformConfigs(input: PlatformConfigInput): { platform: string; gateway: string } {
  const platform = join(input.directory, "platform.yaml");
  const gateway = join(input.directory, "platform-gateway.yaml");
  writeFileSync(platform, JSON.stringify({ platform: platformSectionOf(input) }, null, 2));
  writeFileSync(gateway, JSON.stringify({ gateway: gatewaySectionOf(input) }, null, 2));
  return { platform, gateway };
}

/** The `platform` section. */
function platformSectionOf(input: PlatformConfigInput): Record<string, unknown> {
  const publicHost = `${platformBaseHost}:${input.ports.public}`;
  return {
    logLevel: "info",
    operatorAddress: publicHost,
    baseDomain: publicHost,
    // A service for demos fills them on a domain of their own (`createDemoService`).
    demos: {
      baseDomain: `${demoBaseHost}:${input.ports.public}`,
      contactUrl: "https://example.com/contact",
      products: ["mcp-gateway"],
      service: { slug: "demo", jwks: { keys: [input.demoServiceJwk] } },
    },
    // Installations end TLS before service-gateway, and browsers send HTTPS origins (`isOriginOfHost`).
    publicScheme: "https",
    internalAddress: `platform:${input.ports.platform}`,
    database: input.database,
    spiceDb: input.spiceDb,
    http: { shouldValidateResponses: true, trustedProxies: PRIVATE_NETWORKS, tls: input.tls.platform },
    operators: [platformOperatorEmail],
    mail: {
      from: "Fundus Test <no-reply@platform.test>",
      service: { url: input.mailServiceUrl, secret: testMailSigningSecret },
    },
    mfa: { issuer: "Fundus Test" },
    // The recording webhook endpoint of the run serves plain HTTP (`startWebhookReceiver`).
    webhooks: { isHttpAllowed: true },
    keyManagement: { type: "file", active: "k1", keys: { k1: input.masterKeyFile } },
    valkey: { url: input.valkeyUrl },
    wayOut: { url: `https://gateway:${input.ports.wayOut}` },
    internalSubscribers: [
      {
        name: "mcp-gateway",
        url: `${MCP_GATEWAY_ORIGIN}/api/mcp-gateway/v1/webhooks/platform`,
        eventTypes: SUBSCRIBED_EVENTS,
        secret: testWebhookSecret,
      },
    ],
    products: [{ slug: "mcp-gateway", origin: MCP_GATEWAY_ORIGIN, secret: testClientSecret }],
    rateLimits: { signInsPerAddress: 1000 },
    durations: {
      // The scenarios sign the same address in again and again, each with a mail of its own.
      signInCodeResend: "1s",
      signInCodePauseLimit: "1s",
      // An owner invitation's lifetime starts when POST /tenants begins, which takes seconds on a busy run.
      invitation: "1m",
      readinessTimeout: "1s",
      startRetry: "200ms",
      outboxPoll: "100ms",
      outboxRetry: "200ms",
      webhookRetry: "200ms",
      webhookPoll: "100ms",
      tenantDeletionPoll: "200ms",
      // The operator starts every final deletion; scenarios start it a second after the mark.
      deletionPeriod: "1s",
      manifestRefresh: "1s",
      jwksMaxAge: "1s",
    },
  };
}

/** The `gateway` section of `service-gateway`. */
function gatewaySectionOf(input: PlatformConfigInput): Record<string, unknown> {
  return {
    logLevel: "info",
    platformUrl: `https://platform:${input.ports.platform}`,
    // Serves the host page, which no scenario opens: nothing listens there.
    appPlatformUrl: "https://app-platform:8443",
    tls: input.tls.gateway,
    // The platform's deliveries to the recording webhook endpoint leave through it, and that endpoint is
    // on the run's network: the documentation range stands for the cluster, and the platform and Valkey
    // stay refused as the gateway's own hosts.
    wayOut: { port: input.ports.wayOut, clusterNetworks: ["192.0.2.0/24"], blockedNetworks: [] },
    valkey: { url: input.valkeyUrl },
    http: { trustedProxies: PRIVATE_NETWORKS },
    rateLimits: { perTenant: 100_000, perCredential: 100_000, perClient: 100_000 },
    durations: {
      revocationCheck: "500ms",
      // Scenarios disable and enable the product and expect the next request to see it.
      tenantCache: "0ms",
    },
  };
}
