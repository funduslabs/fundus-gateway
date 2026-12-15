/**
 * The ports inside a gateway container: its HTTP port, its Prometheus
 * endpoint and the control port of its loopback forwarder. Below every
 * ephemeral range (and the forwarder's own, `ForwarderContainer`), so no
 * port the forwarder passes on is one of them.
 */
export const gatewayPorts = { http: 3000, prometheus: 9464, control: 9900 } as const;
