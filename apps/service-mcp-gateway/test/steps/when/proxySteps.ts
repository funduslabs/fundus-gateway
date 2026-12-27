import { When } from "@cucumber/cucumber";
import { interpolate, readJsonPointer, requireLastExchange, waitUntil } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy, sendThroughProxy } from "../../support/http/callThroughProxy.ts";
import { requireProductSlug } from "../../support/requireProductSlug.ts";

When(
  "{string} calls {word} {string} on {string} with the header {string} {string}",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
  ) {
    requireProductSlug(this, product);
    await callThroughProxy(this, { name, method, path, headers: { [header]: value } });
  },
);

When(
  "{string} calls {word} {string} on {string} with the header {string} {string} and:",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
    body: string,
  ) {
    requireProductSlug(this, product);
    await callThroughProxy(this, { name, method, path, headers: { [header]: value }, body });
  },
);

When(
  "{string} calls {word} {string} on {string} with the headers {string} {string} and {string} {string} and:",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
    otherHeader: string,
    otherValue: string,
    body: string,
  ) {
    requireProductSlug(this, product);
    await callThroughProxy(this, {
      name,
      method,
      path,
      headers: { [header]: value, [otherHeader]: otherValue },
      body,
    });
  },
);

When(
  "{string} follows the link {string} on {string}",
  async function (this: GatewayWorld, name: string, link: string, product: string) {
    requireProductSlug(this, product);
    const prefix = `/api/${product}`;
    const path = interpolate(link, this.values);
    if (!path.startsWith(`${prefix}/`)) throw new Error(`The link ${path} is not below ${prefix}.`);
    await callThroughProxy(this, { name, method: "GET", path: path.slice(prefix.length) });
  },
);

When(
  "{string} starts {word} {string} on {string} with the header {string} {string} and:",
  function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    header: string,
    value: string,
    body: string,
  ) {
    requireProductSlug(this, product);
    this.backgroundRequests.push(
      sendThroughProxy(this, { name, method, path, headers: { [header]: value }, body }),
    );
  },
);

When(
  "{string} waits until GET {string} on {string} has the value {string} at {string}",
  { timeout: 15_000 },
  async function (
    this: GatewayWorld,
    name: string,
    path: string,
    product: string,
    expected: string,
    pointer: string,
  ) {
    requireProductSlug(this, product);
    await waitUntil(
      async () => {
        await callThroughProxy(this, { name, method: "GET", path });
        const value = readJsonPointer(requireLastExchange(this).response.json, pointer);
        const text = typeof value === "string" ? value : JSON.stringify(value);
        return text === interpolate(expected, this.values) ? true : undefined;
      },
      { timeoutMs: 10_000, description: `${pointer} of GET ${path} to be ${expected}` },
    );
  },
);

When(
  "{string} calls {word} {string} on {string} through the application {string} with:",
  async function (
    this: GatewayWorld,
    name: string,
    method: string,
    path: string,
    product: string,
    application: string,
    body: string,
  ) {
    requireProductSlug(this, product);
    await callThroughProxy(this, { name, method, path, application, body });
  },
);

When(
  "{string} starts GET {string} on {string}",
  function (this: GatewayWorld, name: string, path: string, product: string) {
    requireProductSlug(this, product);
    this.backgroundRequests.push(sendThroughProxy(this, { name, method: "GET", path }));
  },
);

When("the requests in the background have been answered", async function (this: GatewayWorld) {
  this.exchanges.push(...(await Promise.all(this.backgroundRequests)));
});
