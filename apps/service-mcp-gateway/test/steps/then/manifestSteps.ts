import { Then } from "@cucumber/cucumber";
import { requireLastExchange } from "@fundusstack/testing";
import { manifestSchema } from "@fundusstack/manifest";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then("the response is a manifest the platform accepts", function (this: GatewayWorld) {
  manifestSchema.parse(requireLastExchange(this).response.json);
});
