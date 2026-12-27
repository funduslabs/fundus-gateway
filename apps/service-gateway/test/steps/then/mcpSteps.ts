import { Then } from "@cucumber/cucumber";
import { interpolate, readJsonPointer, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { ok, strictEqual } from "node:assert/strict";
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

Then(
  "the event stream's last message has the value {string} at {string}",
  function (this: GatewayWorld, expected: string, pointer: string) {
    const messages = eventMessagesOf(requireLastExchange(this).response.text);
    const last = messages.at(-1);
    if (last === undefined) throw new Error("The response holds no event.");
    const value = readJsonPointer(last, pointer);
    strictEqual(
      typeof value === "string" ? value : JSON.stringify(value),
      interpolate(expected, this.values),
    );
  },
);

Then(
  "the event stream carries {int} message(s) with the method {string}",
  function (this: GatewayWorld, count: number, method: string) {
    const messages = eventMessagesOf(requireLastExchange(this).response.text);
    const matching = messages.filter((message) => (message as { method?: unknown }).method === method);
    strictEqual(matching.length, count, `The stream carries ${matching.length} messages ${method}.`);
  },
);

Then(
  "the event stream's message {int} has the value {string} at {string}",
  function (this: GatewayWorld, index: number, expected: string, pointer: string) {
    const message = eventMessagesOf(requireLastExchange(this).response.text)[index - 1];
    if (message === undefined) throw new Error(`The response holds no event ${index}.`);
    const value = readJsonPointer(message, pointer);
    strictEqual(
      typeof value === "string" ? value : JSON.stringify(value),
      interpolate(expected, this.values),
    );
  },
);

Then("the event stream carries a keep-alive comment", function (this: GatewayWorld) {
  const { text } = requireLastExchange(this).response;
  ok(text.split("\n").includes(": keep-alive"), `The stream carries no keep-alive comment: ${text}`);
});

Then(
  "the response began within {int} ms and ended after {int} ms",
  function (this: GatewayWorld, beganWithin: number, endedAfter: number) {
    const timing = this.lastTiming;
    if (timing === undefined) throw new Error("No MCP message was sent through the proxy.");
    ok(timing.headersAfterMs < beganWithin, `The response began after ${timing.headersAfterMs} ms.`);
    ok(timing.endedAfterMs >= endedAfter, `The response ended after ${timing.endedAfterMs} ms.`);
  },
);

Then("the first event arrived within {int} ms", function (this: GatewayWorld, within: number) {
  const timing = this.lastTiming;
  if (timing?.firstEventAfterMs === undefined) throw new Error("The last response carried no event.");
  ok(timing.firstEventAfterMs < within, `The first event arrived after ${timing.firstEventAfterMs} ms.`);
});

/** The JSON-RPC messages of an event stream's `data` lines, in order. */
function eventMessagesOf(text: string): unknown[] {
  return text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice("data: ".length)) as unknown);
}
