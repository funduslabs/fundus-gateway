import { Then } from "@cucumber/cucumber";
import { validateManifest } from "@funduslabs/manifest";
import { requireLastExchange } from "@funduslabs/testing";
import packageJson from "../../../package.json" with { type: "json" };
import { manifestSchema } from "../../../src/shared/manifest/manifestSchema.ts";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then("the response is a manifest the platform accepts", function (this: GatewayWorld) {
  manifestSchema.parse(requireLastExchange(this).response.json);
});

Then("the response is a manifest of the earlier format the platform accepts", function (this: GatewayWorld) {
  const validated = validateManifest(requireLastExchange(this).response.json);
  if (!validated.ok) throw validated.error;
});

Then("the manifest's version is the version of the service", function (this: GatewayWorld) {
  const { version } = requireLastExchange(this).response.json as { version?: unknown };
  if (version !== packageJson.version)
    throw new Error(`version is ${String(version)}, not ${packageJson.version}.`);
});
