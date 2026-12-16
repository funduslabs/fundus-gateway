import { Then } from "@cucumber/cucumber";
import { validateManifest } from "@funduslabs/manifest";
import { requireLastExchange } from "@funduslabs/testing";
import { manifestSchema } from "../../../src/shared/manifest/manifestSchema.ts";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then("the response is a manifest the platform accepts", function (this: GatewayWorld) {
  manifestSchema.parse(requireLastExchange(this).response.json);
});

Then("the response is a manifest of the earlier format the platform accepts", function (this: GatewayWorld) {
  const validated = validateManifest(requireLastExchange(this).response.json);
  if (!validated.ok) throw validated.error;
});
