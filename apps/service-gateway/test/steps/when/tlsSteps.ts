import { When } from "@cucumber/cucumber";
import { sendHttpRequest } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

/** The value under which the outcome of a plain HTTP request is remembered. */
export const PLAIN_HTTP_OUTCOME = "plainHttpOutcome";

When(
  "I call {word} {string} on the gateway over plain HTTP",
  async function (this: GatewayWorld, method: string, path: string) {
    const service = this.target ?? this.environment.service;
    try {
      const response = await sendHttpRequest({ port: service.port, host: "127.0.0.1", method, path });
      this.values.set(PLAIN_HTTP_OUTCOME, `answered ${response.status}`);
    } catch (error) {
      this.values.set(
        PLAIN_HTTP_OUTCOME,
        `failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  },
);
