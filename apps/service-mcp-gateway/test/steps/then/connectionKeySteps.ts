import { setTimeout as delay } from "node:timers/promises";
import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import {
  connectionRowOf,
  storedConnectionOf,
  testOAuthClientOf,
  valueOf,
} from "../../support/storedConnectionOf.ts";

/** How long the move of a gateway that just started may take. */
const MOVE_TIMEOUT_MS = 10_000;

Then(
  "the connection of {string} to the server {string} is encrypted with the data key of its tenant",
  { timeout: MOVE_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, principal: string, server: string) {
    const deadline = Date.now() + MOVE_TIMEOUT_MS;
    for (;;) {
      const connection = await storedConnectionOf(this, { principal, server });
      const { tenantId, principalId } = connection;
      // A client with only the tenant's data keys: nothing else decrypts, nothing needs moving.
      const oauth = await testOAuthClientOf(this, { tenantId });
      try {
        const grant = valueOf(
          oauth.reEncryptGrant({
            grant: connection.grant,
            owner: { tenantId, principalId },
            associatedData: connectionRowOf(connection),
          }),
        );
        const client = valueOf(oauth.reEncryptClientSecret({ client: connection.client, tenantId }));
        if (grant === connection.grant && client === connection.client) return;
      } catch (error) {
        if (Date.now() > deadline) throw error;
      }
      if (Date.now() > deadline) {
        throw new Error(`The connection of ${principal} is not under the data key of its tenant.`);
      }
      await delay(200);
    }
  },
);
