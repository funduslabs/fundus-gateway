import { join } from "node:path";
import { Given } from "@cucumber/cucumber";
import { waitUntil } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { sendToService } from "../../support/http/sendToService.ts";
import type { TlsSetup } from "../../support/interfaces/TlsSetup.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";
import { createTlsSetup } from "../../support/tls/createTlsSetup.ts";
import { startInternalPlatform } from "../../support/tls/startInternalPlatform.ts";

Given(
  "a gateway that serves mutual TLS and reaches the platform at its internal address",
  { timeout: 90_000 },
  async function (this: GatewayWorld) {
    await startMutualTlsGateway(this, {});
  },
);

Given(
  "a gateway that serves mutual TLS and reaches the platform and the secret provider at their internal addresses",
  { timeout: 90_000 },
  async function (this: GatewayWorld) {
    await startMutualTlsGateway(this, { hasInternalSecretProvider: true });
  },
);

Given(
  "a gateway that serves mutual TLS, reaches the platform at its internal address and keeps the tokens of at most {int} callers",
  { timeout: 90_000 },
  async function (this: GatewayWorld, callerTokenCacheSize: number) {
    await startMutualTlsGateway(this, { callerTokenCacheSize });
  },
);

/**
 * Starts a gateway that serves mutual TLS and reaches the platform at a
 * recording internal address; with `hasInternalSecretProvider` also the
 * secret provider, behind an internal address of its own that requires a
 * client certificate of the internal authority, as in Fundus Cloud.
 */
async function startMutualTlsGateway(
  world: GatewayWorld,
  input: { readonly callerTokenCacheSize?: number; readonly hasInternalSecretProvider?: boolean },
): Promise<void> {
  const { hasInternalSecretProvider, ...options } = input;
  const { environment } = world;
  const name = `mutual-tls-${world.replicas.length + 1}`;
  const tls = await createTlsSetup(join(environment.runDirectory, `${name}-${Date.now()}`));
  world.tls = tls;
  world.internalPlatform = await startInternalPlatform(tls.platform, world.fakePlatform.url);
  if (hasInternalSecretProvider === true) {
    world.internalSecretProvider = await startInternalPlatform(
      tls.secretProvider,
      environment.secretProvider.address,
    );
  }
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    journal: environment.journal,
    valkey: environment.valkey,
    fakePlatform: environment.fakePlatform,
    secretProvider: world.internalSecretProvider?.url ?? environment.secretProvider.address,
    directory: environment.runDirectory,
    name,
    tls: { files: tls.gateway, internalUrl: world.internalPlatform.url },
    ...options,
  });
  const gateway = await startGateway({
    configFile,
    runDirectory: environment.runDirectory,
    name,
    isTls: true,
  });
  world.replicas.push(gateway);
  world.target = gateway;
  world.tlsClient = { authority: tls.authority };
  // Ready once migrated, so a scenario does not race the migrations; not recorded, it is setup.
  await waitUntil(
    async () => {
      const ready = await sendToService(world, {
        port: gateway.port,
        host: "127.0.0.1",
        method: "GET",
        path: "/api/mcp-gateway/v1/health/ready",
      });
      return ready.status === 200 ? true : undefined;
    },
    { timeoutMs: 60_000, description: "the TLS gateway to be ready", intervalMs: 250 },
  );
}

Given(
  /^requests to the gateway present (no client certificate|a client certificate of the internal authority|a client certificate of another authority)$/,
  function (this: GatewayWorld, which: string) {
    const tls = requireTls(this);
    const certificate =
      which === "no client certificate"
        ? undefined
        : which.endsWith("internal authority")
          ? tls.trustedClient
          : tls.foreignClient;
    this.tlsClient = { authority: tls.authority, ...(certificate === undefined ? {} : { certificate }) };
  },
);

/** The internal authority of the scenario; fails without a gateway that serves mutual TLS. */
function requireTls(world: GatewayWorld): TlsSetup {
  if (world.tls === undefined) throw new Error("No gateway of the scenario serves mutual TLS.");
  return world.tls;
}

Given(
  "the platform's internal address answers the next call with a bearer token with 401",
  function (this: GatewayWorld) {
    if (this.internalPlatform === undefined)
      throw new Error("No gateway of the scenario reaches an internal address.");
    this.internalPlatform.refuseNextBearerCall();
  },
);
