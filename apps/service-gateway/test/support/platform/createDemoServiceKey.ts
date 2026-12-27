import { generateKeyPairSync, type KeyObject } from "node:crypto";

/** The key pair of the service for demos of a run: the platform's configuration names the public one. */
export interface DemoServiceKey {
  readonly privateKey: KeyObject;
  readonly publicJwk: Readonly<Record<string, unknown>> & { readonly kid: string };
}

/** The `kid` of the key. */
const KEY_ID = "demo-key";

/** Creates the ES256 key pair with which the service for demos authenticates at the platform. */
export function createDemoServiceKey(): DemoServiceKey {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  return { privateKey, publicJwk: { ...publicKey.export({ format: "jwk" }), kid: KEY_ID, alg: "ES256" } };
}
