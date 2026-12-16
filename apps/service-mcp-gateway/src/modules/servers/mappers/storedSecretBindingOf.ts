/**
 * What the stored secret of a server is bound to besides its tenant: the
 * row and the URL it was configured for. A ciphertext copied to another
 * server, or left on a server whose URL was changed in the database, does
 * not decrypt, so the secret never reaches another target system.
 */
export function storedSecretBindingOf(server: {
  readonly id: string;
  readonly url: string;
}): Readonly<Record<string, string>> {
  return { record: "servers_server", field: "credential_secret", id: server.id, url: server.url };
}
