import { z } from "zod";

/** zod schema of `platform` of the gateway's section. */
export const platformConfigSchema = z.object({
  /** The tenant's public address (or the base domain's, whose subdomains are tenants); the SDK's `platformUrl`. */
  baseUrl: z.url(),
  /**
   * Where the gateway reaches the platform's JWKS and API, when not at
   * `baseUrl`. The platform serves its JWKS only on its base and tenant
   * hosts, so this address must reach it under the name of `baseUrl`
   * (e.g. split-horizon DNS inside the cluster).
   */
  url: z.url().optional(),
  /**
   * The platform's address inside the installation,
   * `https://<platform.internalAddress>` (e.g. `https://platform:3000`).
   * With it every call of the gateway to the platform (its API, token
   * endpoint, JWKS, event intake and authorisation API) goes there over
   * mutual TLS, with the certificate of `http.tls` as client certificate,
   * and the platform takes the tenant from the JWT. Needs `http.tls`.
   */
  internalUrl: z
    .url()
    .refine((value) => new URL(value).protocol === "https:", "Must be an https:// URL.")
    .optional(),
  /** Secret of the gateway's client credentials grant, a reference such as `${env:NAME}`. */
  clientSecret: z.string().min(1),
  /**
   * How many callers' exchanged JWTs the gateway keeps at once (tenant,
   * principal, client and scope each); beyond it the oldest is exchanged
   * again on its next request.
   */
  callerTokenCacheSize: z.int().min(1).max(1_000_000).default(10_000),
  /**
   * Signing secret of the platform's deliveries to `/api/mcp-gateway/v1/webhooks/platform`
   * (`whsec_<base64>`, the secret of the platform's `internalSubscribers` entry), a
   * reference such as `${env:NAME}`. Without it every delivery is refused
   * and no platform event (`platform.user.*`, `platform.tenant.updated`,
   * `platform.tenant.purge_due`, `platform.product.*`) is handled.
   */
  webhookSecret: z
    .string()
    .regex(/^whsec_[A-Za-z0-9+/]{32,}={0,2}$/u, "Must be a Standard Webhooks secret, whsec_<base64>.")
    .optional(),
});
