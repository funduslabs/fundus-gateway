---
"@fundusstack/service-gateway": minor
---

Connecting an account follows the server's own sign-in challenge: the gateway asks the server for its tools without a credential and reads the Protected Resource Metadata at the `resource_metadata` URL of the `401` answer (RFC 9728 § 5.1), as the MCP authorization specification asks. Before, it looked only at the well-known URLs, so a server that offers its metadata anywhere else could not be connected. Without `resource_metadata` the well-known URLs are read as before. The scopes of the challenge, when it names any, are asked for instead of those of the metadata; scopes configured for the server still win. Servers that are already connected keep the authorization server found before.
