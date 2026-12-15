/**
 * Plain Node, as in the gateway's Dockerfile, for the containers of the
 * features that run a script of this repository (the loopback forwarder, the
 * stub servers): they import nothing but Node's own modules and each other.
 */
export const nodeImage =
  "node:24.23.0-alpine3.24@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c";
