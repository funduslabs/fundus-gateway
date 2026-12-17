import { Then } from "@cucumber/cucumber";
import { requireLastExchange } from "@fundusstack/testing";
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

Then(
  "the platform's internal address exchanged the JWT the gateway received and never got it as a bearer token",
  function (this: GatewayWorld) {
    const authorization = requireLastExchange(this).request.headers.authorization;
    const received = authorization?.replace(/^Bearer /, "");
    if (received === undefined) throw new Error("The last request to the gateway had no bearer token.");
    const calls = this.internalPlatform?.calls ?? [];
    const exchanged = calls.some(
      (call) =>
        call.grantType === "urn:ietf:params:oauth:grant-type:token-exchange" &&
        call.subjectToken === received &&
        call.peer === "mcp-gateway",
    );
    if (!exchanged) throw new Error(`The received JWT was not exchanged: ${JSON.stringify(calls)}`);
    const forwarded = calls.filter((call) => call.authorization?.includes(received) === true);
    if (forwarded.length > 0) {
      throw new Error(`The received JWT was sent on: ${JSON.stringify(forwarded.map((call) => call.path))}`);
    }
  },
);
