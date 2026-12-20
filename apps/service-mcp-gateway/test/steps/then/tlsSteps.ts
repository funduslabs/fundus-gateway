import { Then } from "@cucumber/cucumber";
import { readFileSync } from "node:fs";
import { requireLastExchange } from "@fundusstack/testing";
import type { InternalPlatformCall } from "../../support/interfaces/InternalPlatform.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { decodeJwtPart } from "../../support/tokens/decodeJwtPart.ts";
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
  "the secret provider's internal address was called for {string} with the client certificate {string}",
  function (this: GatewayWorld, path: string, peer: string) {
    const calls = this.internalSecretProvider?.calls ?? [];
    if (!calls.some((call) => call.path.startsWith(path) && call.peer === peer)) {
      throw new Error(`No call for ${path} with ${peer}: ${JSON.stringify(calls)}`);
    }
  },
);

/** The grant type of the token exchange (RFC 8693). */
const TOKEN_EXCHANGE = "urn:ietf:params:oauth:grant-type:token-exchange";

/** The token exchanges the platform's internal address received, oldest first. */
function exchangesOf(world: GatewayWorld): readonly InternalPlatformCall[] {
  return (world.internalPlatform?.calls ?? []).filter((call) => call.grantType === TOKEN_EXCHANGE);
}

/** The bearer token of the scenario's last request to the gateway. */
function lastReceivedJwt(world: GatewayWorld): string {
  const received = requireLastExchange(world).request.headers.authorization?.replace(/^Bearer /, "");
  if (received === undefined) throw new Error("The last request to the gateway had no bearer token.");
  return received;
}

Then(/^the JWT of the last request was (not )?exchanged$/, function (this: GatewayWorld, not: string | null) {
  const received = lastReceivedJwt(this);
  const exchanged = exchangesOf(this).some((call) => call.subjectToken === received);
  // Cucumber passes `null` for an optional group that did not match.
  if (exchanged === Boolean(not)) {
    throw new Error(`The JWT of the last request was ${exchanged ? "" : "not "}exchanged.`);
  }
});

Then(
  /^the platform's internal address exchanged (\d+) JWTs? of "([^"]*)"$/,
  function (this: GatewayWorld, count: string, name: string) {
    const { id } = requirePrincipal(this, name);
    const exchanged = exchangesOf(this).filter(
      (call) =>
        call.subjectToken !== undefined && decodeJwtPart(call.subjectToken.split(".")[1] ?? "").sub === id,
    );
    if (exchanged.length !== Number(count)) {
      throw new Error(`${exchanged.length} JWTs of ${name} were exchanged, not ${count}.`);
    }
  },
);

Then("the gateway's log contains none of the JWTs it received or sent", function (this: GatewayWorld) {
  const gateway = this.target;
  if (gateway === undefined) throw new Error("The scenario started no gateway of its own.");
  const received = this.exchanges.flatMap((exchange) => {
    const token = exchange.request.headers.authorization?.replace(/^Bearer /, "");
    return token === undefined ? [] : [token];
  });
  const sent = (this.internalPlatform?.calls ?? []).flatMap((call) =>
    call.authorization?.startsWith("Bearer ") === true ? [call.authorization.slice("Bearer ".length)] : [],
  );
  if (received.length === 0 || sent.length === 0)
    throw new Error("No JWT was received or sent to compare with.");
  const log = readFileSync(gateway.logFile, "utf8");
  // A JWT's signature alone identifies it, so no part of one may appear either.
  const leaked = [...received, ...sent].filter((token) => log.includes(token.split(".")[2] ?? token));
  if (leaked.length > 0) throw new Error(`The gateway's log contains ${leaked.length} of its JWTs.`);
});

Then(
  "the platform's internal address never got a JWT the gateway received as a bearer token",
  function (this: GatewayWorld) {
    const received = this.exchanges.flatMap((exchange) => {
      const token = exchange.request.headers.authorization?.replace(/^Bearer /, "");
      return token === undefined ? [] : [token];
    });
    if (received.length === 0) throw new Error("The gateway received no JWT.");
    const forwarded = (this.internalPlatform?.calls ?? []).filter((call) =>
      received.some((token) => call.authorization?.includes(token) === true),
    );
    if (forwarded.length > 0) {
      throw new Error(`A received JWT was sent on: ${JSON.stringify(forwarded.map((call) => call.path))}`);
    }
  },
);
