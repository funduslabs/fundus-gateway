import { When } from "@cucumber/cucumber";
import { interpolate } from "@funduslabs/testing";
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
