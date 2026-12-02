import { Then } from "@cucumber/cucumber";
import { interpolate, readJsonPointer, requireLastExchange } from "@funduslabs/testing";
import { strictEqual } from "node:assert/strict";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then(
  "the event stream's message has the value {string} at {string}",
  function (this: GatewayWorld, expected: string, pointer: string) {
    const { response } = requireLastExchange(this);
    const data = response.text
      .split("\n")
      .find((line) => line.startsWith("data: "))
      ?.slice("data: ".length);
    if (data === undefined) throw new Error(`The response holds no event: ${response.text}`);
    const value = readJsonPointer(JSON.parse(data), pointer);
    strictEqual(
      typeof value === "string" ? value : JSON.stringify(value),
      interpolate(expected, this.values),
    );
  },
);

Then("the MCP result lists the tools {string}", function (this: GatewayWorld, expected: string) {
  const { response } = requireLastExchange(this);
  const tools = readJsonPointer(response.json, "/result/tools");
  if (!Array.isArray(tools)) throw new Error(`The response lists no tools: ${response.text}`);
  strictEqual(
    tools.map((tool: { readonly name?: unknown }) => tool.name).join(", "),
    interpolate(expected, this.values),
  );
});

Then("the response does not contain {string}", function (this: GatewayWorld, text: string) {
  const { response } = requireLastExchange(this);
  if (response.text.includes(interpolate(text, this.values))) {
    throw new Error(`The response contains "${text}": ${response.text}`);
  }
});
