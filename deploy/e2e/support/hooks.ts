/**
 * @file Cucumber hooks: the first run of the fresh bundle once before every
 * scenario (the bundle has one tenant, which can be created once), and the
 * scenario's world.
 */
import { BeforeAll, setDefaultTimeout, setWorldConstructor } from "@cucumber/cucumber";
import { E2eWorld } from "./E2eWorld.ts";
import { installation } from "./installation.ts";
import { setUpInstallation } from "./setUpInstallation.ts";

/** Default time limit of a step: a mail, a token exchange or a proxied call. */
const STEP_TIMEOUT_MS = 45_000;

/** Time limit of the first run, with mails and the license reaching the proxy. */
const SETUP_TIMEOUT_MS = 300_000;

setWorldConstructor(E2eWorld);
setDefaultTimeout(STEP_TIMEOUT_MS);

BeforeAll({ timeout: SETUP_TIMEOUT_MS }, async () => {
  installation.set(await setUpInstallation());
});
