import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createCertificateAuthority,
  issueCertificate,
  revealPrivateKey,
  type ICertificateAuthority,
  type ICertificateUsage,
} from "@fundusstack/mtls";
import type { PemPair, TlsFiles, TlsSetup } from "../interfaces/TlsSetup.ts";

/** How long the scenario's authorities and certificates are valid. */
const VALID_FOR_MS = 24 * 60 * 60 * 1000;

/**
 * Creates the internal authority of a scenario, as an installation's
 * `generate-certificates.sh` or cert-manager does, with the certificates of
 * the gateway, the platform's internal address and the secret provider's (all for 127.0.0.1,
 * where the scenario and the gateway container reach them) and of a client,
 * and a second authority with a client certificate of its own. The files
 * are written below `directory`, readable for the gateway's user.
 */
export async function createTlsSetup(directory: string): Promise<TlsSetup> {
  const authority = await createCertificateAuthority({
    commonName: "Fundus test internal authority",
    validForMs: VALID_FOR_MS,
  });
  const foreignAuthority = await createCertificateAuthority({
    commonName: "Another authority",
    validForMs: VALID_FOR_MS,
  });
  const write = async (name: string, usages: readonly ICertificateUsage[], commonName: string) =>
    filesOf(directory, name, authority, await issue(authority, commonName, usages));
  return {
    authority: authority.certificate,
    gateway: await write("gateway", ["server", "client"], "mcp-gateway"),
    platform: await write("platform", ["server", "client"], "service-platform"),
    secretProvider: await write("secret-provider", ["server"], "secret-provider"),
    trustedClient: await issue(authority, "service-gateway", ["client"]),
    foreignClient: await issue(foreignAuthority, "service-gateway", ["client"]),
  };
}

/** A certificate of `authority` for 127.0.0.1 and `localhost`, with its key. */
async function issue(
  authority: ICertificateAuthority,
  commonName: string,
  usages: readonly ICertificateUsage[],
): Promise<PemPair> {
  const issued = await issueCertificate({
    authority,
    commonName,
    usages,
    dnsNames: ["localhost"],
    ipAddresses: ["127.0.0.1"],
    validForMs: VALID_FOR_MS,
  });
  if (!issued.isOk) throw new Error(issued.error.detail);
  const key = revealPrivateKey(issued.value.privateKey);
  if (!key.isOk) throw new Error(key.error.detail);
  return { cert: issued.value.certificate, key: key.value };
}

/** Writes a certificate, its key and the authority as the files of one service. */
function filesOf(directory: string, name: string, authority: ICertificateAuthority, pair: PemPair): TlsFiles {
  const folder = join(directory, name);
  mkdirSync(folder, { recursive: true });
  const files = {
    certificateFile: join(folder, "tls.crt"),
    privateKeyFile: join(folder, "tls.key"),
    authorityFile: join(folder, "ca.crt"),
  };
  writeFileSync(files.certificateFile, pair.cert);
  writeFileSync(files.privateKeyFile, pair.key);
  writeFileSync(files.authorityFile, authority.certificate);
  return files;
}
