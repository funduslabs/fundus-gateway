import { Given, When } from "@cucumber/cucumber";
import { waitUntil } from "@fundusstack/testing-sdk/steps";
import { Valkey } from "iovalkey";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import {
  endPlatformSecretBindings,
  deletePlatformSecret,
  grantPlatformSecretRight,
  replacePlatformSecret,
  storePlatformSecret,
} from "../../support/platform/platformSecrets.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { requireRealOrganization } from "../../support/requireRealOrganization.ts";
import { startGateway } from "../../support/service/startGateway.ts";

Given(
  "{string} has the platform secret {string} with the value {string}",
  async function (this: GatewayWorld, organization: string, reference: string, value: string) {
    // Gherkin has no escape for a line break inside a string.
    const text = value.replaceAll("\\n", "\n");
    await storePlatformSecret(requireRealOrganization(this, organization), { reference, value: text });
  },
);

Given(
  "{string} has the right {string} on the secret folder {string} of {string}",
  async function (this: GatewayWorld, name: string, right: string, path: string, organization: string) {
    const principal = this.realPrincipals.get(requirePrincipal(this, name).id);
    if (principal === undefined) throw new Error(`${name} is not a principal of the real platform.`);
    await grantPlatformSecretRight(requireRealOrganization(this, organization), principal, { path, right });
  },
);

When(
  "the platform secret {string} of {string} gets the value {string}",
  async function (this: GatewayWorld, reference: string, organization: string, value: string) {
    await replacePlatformSecret(requireRealOrganization(this, organization), { reference, value });
  },
);

When(
  "the bindings of the platform secret {string} of {string} are ended at the platform",
  async function (this: GatewayWorld, reference: string, organization: string) {
    await endPlatformSecretBindings(requireRealOrganization(this, organization), reference);
  },
);

Given(
  "the platform secret {string} of {string} is deleted",
  async function (this: GatewayWorld, reference: string, organization: string) {
    const answer = await deletePlatformSecret(requireRealOrganization(this, organization), reference);
    if (answer.status !== 204) throw new Error(`Deleting ${reference} answered ${answer.status}.`);
  },
);

Given(
  "a second replica of the gateway runs beside it",
  { timeout: 120_000 },
  async function (this: GatewayWorld) {
    if (!this.isRealPlatform) throw new Error("Tag the scenario @platform.");
    const { network, runDirectory, platform } = this.environment;
    // On the same database and Valkey, but not where the platform delivers its events.
    const replica = await startGateway({
      configFile: platform.configFile,
      runDirectory,
      name: "platform-gateway-2",
      isTls: true,
      network: { network, alias: "mcp-gateway-2" },
    });
    this.replicas.push(replica);
  },
);

When(
  "the definition checks of the MCP server {string} run {int} more times",
  { timeout: 60_000 },
  async function (this: GatewayWorld, name: string, count: number) {
    const server = requireMcpServer(this, name);
    const before = (await server.requests()).length;
    await waitUntil(async () => ((await server.requests()).length >= before + count ? true : undefined), {
      timeoutMs: 50_000,
      description: `${count} definition checks of the MCP server ${name}`,
    });
  },
);

When(
  "the replicas of the gateway were told the event {string} of {string}",
  async function (this: GatewayWorld, type: string, organization: string) {
    const { tenantId } = requireRealOrganization(this, organization);
    const valkey = new Valkey(this.environment.valkey.url);
    try {
      await waitUntil(
        async () => {
          const entries = await valkey.xrange("mcp-gateway:secret-events", "-", "+");
          return entries.some(([, [, event = ""]]) => event.includes(tenantId) && event.includes(type))
            ? true
            : undefined;
        },
        { timeoutMs: 10_000, description: `the event ${type} of ${organization}` },
      );
    } finally {
      valkey.disconnect();
    }
  },
);
