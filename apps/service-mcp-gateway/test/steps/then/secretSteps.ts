import { readFileSync } from "node:fs";
import { Then } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then("the gateway's log does not contain {string}", function (this: GatewayWorld, text: string) {
  const log = readFileSync((this.target ?? this.environment.service).logFile, "utf8");
  if (log.includes(text)) throw new Error(`The gateway's log contains "${text}".`);
});

Then("no response of the scenario contains {string}", function (this: GatewayWorld, text: string) {
  const leaking = this.exchanges.filter(
    ({ response }) =>
      response.text.includes(text) || Object.values(response.headers).some((value) => value.includes(text)),
  );
  if (leaking.length > 0) throw new Error(`${leaking.length} responses contain "${text}".`);
});

Then(
  "no event or message of the outbox contains {string}",
  async function (this: GatewayWorld, text: string) {
    const rows = await useDatabase(
      this.environment.postgres.url,
      (sql) => sql<{ count: number }[]>`
      select count(*)::int as count from mcp_gateway.outbox_message where strpos(payload::text, ${text}) > 0`,
    );
    if (rows[0]?.count !== 0) throw new Error(`${rows[0]?.count} outbox messages contain "${text}".`);
    const events = this.fakePlatform.receivedEvents().filter((event) => JSON.stringify(event).includes(text));
    if (events.length > 0)
      throw new Error(`The platform received ${events.length} events containing "${text}".`);
  },
);
