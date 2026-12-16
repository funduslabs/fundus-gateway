import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { PLAIN_HTTP_OUTCOME } from "../when/tlsSteps.ts";

Then("no HTTP response came back", function (this: GatewayWorld) {
  const outcome = this.values.get(PLAIN_HTTP_OUTCOME);
  if (outcome === undefined || !outcome.startsWith("failed")) {
    throw new Error(`The plain HTTP request ${outcome ?? "was not sent"}.`);
  }
});

Then(
  "the platform's internal address was called for {string} with the client certificate {string}",
  function (this: GatewayWorld, path: string, peer: string) {
    const calls = this.internalPlatform?.calls ?? [];
    if (!calls.some((call) => call.path.startsWith(path) && call.peer === peer)) {
      throw new Error(`No call for ${path} with ${peer}: ${JSON.stringify(calls)}`);
    }
  },
);
