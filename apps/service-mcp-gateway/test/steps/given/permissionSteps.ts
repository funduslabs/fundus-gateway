import { strictEqual } from "node:assert/strict";
import { Given } from "@cucumber/cucumber";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy } from "../../support/http/callThroughProxy.ts";

Given(
  "{string} granted the permission {string} with:",
  async function (this: GatewayWorld, principal: string, valueName: string, body: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/permissions",
      body: interpolate(body, this.values),
    });
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 201, `Granting ${valueName} answered ${response.status}: ${response.text}`);
    const { data } = response.json as { data: { id: string } };
    this.values.set(valueName, data.id);
    this.values.set(`${valueName}Etag`, response.headers["etag"] ?? "");
  },
);
