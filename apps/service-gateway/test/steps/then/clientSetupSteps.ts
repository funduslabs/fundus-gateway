import { Then } from "@cucumber/cucumber";
import { interpolate, readJsonPointer, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { deepStrictEqual } from "node:assert/strict";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

/**
 * The server configuration an install link carries: Cursor's in the
 * Base64 JSON of its `config` parameter, VS Code's as the URL-encoded JSON
 * of its whole query.
 */
function configurationOf(link: string): unknown {
  const url = new URL(link);
  if (url.protocol === "cursor:") {
    return JSON.parse(Buffer.from(url.searchParams.get("config") ?? "", "base64").toString("utf8"));
  }
  if (url.protocol === "vscode:") return JSON.parse(decodeURIComponent(url.search.slice(1)));
  throw new Error(`${link} is no install link of Cursor or VS Code.`);
}

Then(
  "the install link at {string} carries the configuration:",
  function (this: GatewayWorld, pointer: string, expected: string) {
    const { response } = requireLastExchange(this);
    const link = readJsonPointer(response.json, pointer);
    if (typeof link !== "string") throw new Error(`${pointer} is no link: ${response.text}`);
    deepStrictEqual(configurationOf(link), JSON.parse(interpolate(expected, this.values)));
  },
);
