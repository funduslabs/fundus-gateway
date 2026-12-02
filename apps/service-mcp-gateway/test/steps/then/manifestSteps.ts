import { Then } from "@cucumber/cucumber";
import { validateManifest } from "@funduslabs/manifest";
import { requireLastExchange } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then("the response is a manifest the platform accepts", function (this: GatewayWorld) {
  const validated = validateManifest(requireLastExchange(this).response.json);
  if (!validated.ok) throw validated.error;
});
