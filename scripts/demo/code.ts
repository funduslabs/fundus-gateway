/**
 * @file Prints the current authenticator code (RFC 6238) of a person whose
 * authenticator the seed enrolled, from `deploy/demo/.generated/seed-state.json`.
 */
import { totpOf } from "@fundusstack/mcp-gateway-installation";
import { readState } from "./demoApi.ts";

const email = process.argv[2] ?? "operator@example.com";
const secret = readState().authenticators[email];
if (secret === undefined) {
  console.error(`The seed enrolled no authenticator for ${email}.`);
  process.exit(1);
}
console.log(totpOf(secret));
