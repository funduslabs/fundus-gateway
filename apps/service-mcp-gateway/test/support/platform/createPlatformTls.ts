import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createCertificateAuthority,
  issueCertificate,
  revealPrivateKey,
  type ICertificateAuthority,
} from "@fundusstack/server-sdk/mtls";
import type { TlsFiles } from "../interfaces/TlsSetup.ts";
import type { PlatformTls } from "../interfaces/PlatformTls.ts";

/** How long the authority and certificates of a run are valid. */
const VALID_FOR_MS = 24 * 60 * 60 * 1000;

/**
 * Creates the internal authority of the real platform of a run, as the
 * Compose bundle's `generate-certificates.sh` does: a server and client
 * certificate for each of `service-platform`, `service-gateway` and
 * `mcp-gateway`, named for their host names on the run's network
 * (`platform`, `gateway`, `mcp-gateway`). The files are written below
 * `directory`, readable for the containers' users.
 */
export async function createPlatformTls(directory: string): Promise<PlatformTls> {
  const authority = await createCertificateAuthority({
    commonName: "Fundus test platform authority",
    validForMs: VALID_FOR_MS,
  });
  return {
    platform: await writeService({ directory, authority, commonName: "service-platform", host: "platform" }),
    gateway: await writeService({ directory, authority, commonName: "service-gateway", host: "gateway" }),
    mcpGateway: await writeService({ directory, authority, commonName: "mcp-gateway", host: "mcp-gateway" }),
  };
}

/** Issues the certificate of one service and writes it, its key and the authority as its files. */
async function writeService(input: {
  readonly directory: string;
  readonly authority: ICertificateAuthority;
  readonly commonName: string;
  readonly host: string;
}): Promise<TlsFiles> {
  const issued = await issueCertificate({
    authority: input.authority,
    commonName: input.commonName,
    usages: ["server", "client"],
    dnsNames: [input.host],
    validForMs: VALID_FOR_MS,
  });
  if (!issued.isOk) throw new Error(issued.error.detail);
  const key = revealPrivateKey(issued.value.privateKey);
  if (!key.isOk) throw new Error(key.error.detail);
  const folder = join(input.directory, "platform-tls", input.host);
  mkdirSync(folder, { recursive: true });
  const files = {
    certificateFile: join(folder, "tls.crt"),
    privateKeyFile: join(folder, "tls.key"),
    authorityFile: join(folder, "ca.crt"),
  };
  writeFileSync(files.certificateFile, issued.value.certificate, { mode: 0o644 });
  writeFileSync(files.privateKeyFile, key.value, { mode: 0o644 });
  writeFileSync(files.authorityFile, input.authority.certificate, { mode: 0o644 });
  return files;
}
