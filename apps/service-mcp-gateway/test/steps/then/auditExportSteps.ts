import { readFileSync } from "node:fs";
import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import { interpolate, readJsonPointer } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import { Ajv } from "ajv";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

/** The OCSF 1.10.0 schema of the class API Activity with the profile Security Control. */
const validateApiActivity = new Ajv({ strict: false, allErrors: true }).compile(
  JSON.parse(
    readFileSync(new URL("../../support/ocsf/apiActivity-1.10.0.schema.json", import.meta.url), "utf8"),
  ),
);

/** The JSON lines of the last response, each parsed. */
function linesOf(world: GatewayWorld): Record<string, unknown>[] {
  const exchange = world.exchanges.at(-1);
  ok(exchange !== undefined, "No request was sent.");
  const text = exchange.response.text;
  ok(text === "" || text.endsWith("\n"), "The export does not end with a line break.");
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

Then("the export holds {int} line(s)", function (this: GatewayWorld, count: number) {
  strictEqual(linesOf(this).length, count);
});

Then(
  "the export holds the records {string} in this order at {string}",
  function (this: GatewayWorld, ids: string, pointer: string) {
    deepStrictEqual(
      linesOf(this).map((line) => readJsonPointer(line, pointer)),
      ids.split(",").map((id) => interpolate(id.trim(), this.values)),
    );
  },
);

Then(
  "line {int} of the export has the value {string} at {string}",
  function (this: GatewayWorld, number: number, expected: string, pointer: string) {
    const line = linesOf(this)[number - 1];
    ok(line !== undefined, `The export has no line ${number}.`);
    strictEqual(
      JSON.stringify(readJsonPointer(line, pointer)),
      JSON.stringify(JSON.parse(interpolate(expected, this.values))),
    );
  },
);

Then(
  "line {int} of the export has no {string}",
  function (this: GatewayWorld, number: number, member: string) {
    const line = linesOf(this)[number - 1];
    ok(line !== undefined, `The export has no line ${number}.`);
    ok(!(member in line), `Line ${number} of the export has ${member}.`);
  },
);

Then("every line of the export is a valid OCSF 1.10.0 API Activity event", function (this: GatewayWorld) {
  const lines = linesOf(this);
  ok(lines.length > 0, "The export is empty.");
  for (const [index, line] of lines.entries()) {
    ok(
      validateApiActivity(line),
      `Line ${index + 1} breaks OCSF: ${JSON.stringify(validateApiActivity.errors)}`,
    );
  }
});

Then("the response never holds {string}", function (this: GatewayWorld, text: string) {
  const exchange = this.exchanges.at(-1);
  ok(exchange !== undefined, "No request was sent.");
  ok(!exchange.response.text.includes(interpolate(text, this.values)), `The response holds ${text}.`);
});

Then(
  "the outbox never holds {string} in an event {string} of {string}",
  async function (this: GatewayWorld, text: string, type: string, name: string) {
    const tenantId = requireOrganization(this, name).tenantId;
    const rows = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ payload: unknown }[]>`
        select payload from mcp_gateway.outbox_message
        where tenant_id = ${tenantId} and payload->>'kind' = 'event' and payload->'event'->>'type' = ${type}`,
    );
    ok(rows.length > 0, `The outbox holds no event ${type} of ${name}.`);
    ok(!JSON.stringify(rows).includes(interpolate(text, this.values)), `An event ${type} holds ${text}.`);
  },
);
