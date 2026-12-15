/**
 * The secret the fake platform's deliveries to `/api/mcp-gateway/v1/webhooks/platform` are
 * signed with in the features: `platform.webhookSecret` of the test
 * configuration. A test value, not a secret.
 */
export const testWebhookSecret = `whsec_${Buffer.alloc(32, 7).toString("base64")}`;
