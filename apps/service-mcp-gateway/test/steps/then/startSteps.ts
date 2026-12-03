import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

/** The log of the gateway that did not start; fails when it started. */
function failedStartOf(world: GatewayWorld): string {
  if (world.failedStart === undefined) throw new Error("The gateway started.");
  return world.failedStart;
}

Then("that gateway does not start", function (this: GatewayWorld) {
  failedStartOf(this);
});

Then("that gateway starts", function (this: GatewayWorld) {
  if (this.failedStart !== undefined) throw new Error(`The gateway did not start:\n${this.failedStart}`);
});

Then("its log names the problem {string}", function (this: GatewayWorld, problem: string) {
  if (!failedStartOf(this).includes(problem))
    throw new Error(`The log does not name ${problem}:\n${this.failedStart}`);
});

Then("its log does not contain {string}", function (this: GatewayWorld, text: string) {
  if (failedStartOf(this).includes(text)) throw new Error(`The log contains "${text}":\n${this.failedStart}`);
});
