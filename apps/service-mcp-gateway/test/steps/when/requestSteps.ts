import { When } from "@cucumber/cucumber";
import { interpolate } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { sendToGateway } from "../../support/http/sendToGateway.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";

When(
  "I call {word} {string} on the gateway",
  async function (this: GatewayWorld, method: string, path: string) {
    await sendToGateway(this, { method, path });
  },
);

When(
  "I call {word} {string} on the gateway with the bearer token {string}",
  async function (this: GatewayWorld, method: string, path: string, token: string) {
    await sendToGateway(this, { method, path, bearerToken: interpolate(token, this.values) });
  },
);

When(
  "{string} calls {word} {string} on the gateway directly",
  async function (this: GatewayWorld, name: string, method: string, path: string) {
    const principal = requirePrincipal(this, name);
    const bearerToken = await this.fakePlatform.mintProductJwt({ principalId: principal.id });
    await sendToGateway(this, { method, path, bearerToken });
  },
);

When(
  "{string} calls {word} {string} on the gateway directly through the tenant origin {string}",
  async function (this: GatewayWorld, name: string, method: string, path: string, origin: string) {
    const principal = requirePrincipal(this, name);
    const bearerToken = await this.fakePlatform.mintProductJwt({ principalId: principal.id });
    await sendToGateway(this, { method, path, bearerToken, forwardedOrigin: origin });
  },
);

When(
  "{string} calls {word} {string} on the gateway directly through the application {string}",
  async function (this: GatewayWorld, name: string, method: string, path: string, applicationId: string) {
    const principal = requirePrincipal(this, name);
    const bearerToken = await this.fakePlatform.mintProductJwt({ principalId: principal.id, applicationId });
    await sendToGateway(this, { method, path, bearerToken });
  },
);

When(
  "{string} calls {word} {string} on the gateway directly with:",
  async function (this: GatewayWorld, name: string, method: string, path: string, body: string) {
    const principal = requirePrincipal(this, name);
    const bearerToken = await this.fakePlatform.mintProductJwt({ principalId: principal.id });
    await sendToGateway(this, { method, path, bearerToken, body });
  },
);

When(
  "{string} calls {word} {string} on the gateway directly with the header {string} {string} and:",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    header: string,
    value: string,
    body: string,
  ) {
    const principal = requirePrincipal(this, name);
    const bearerToken = await this.fakePlatform.mintProductJwt({ principalId: principal.id });
    await sendToGateway(this, { method, path, bearerToken, headers: { [header]: value }, body });
  },
);

When(
  /^"([^"]*)" calls (\w+) "([^"]*)" on the gateway directly with (?:her|his|their) platform token$/,
  async function (this: GatewayWorld, name: string, method: string, path: string) {
    await sendToGateway(this, { method, path, bearerToken: requirePrincipal(this, name).token });
  },
);
