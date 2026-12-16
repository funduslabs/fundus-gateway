import type { ServiceProcess } from "@fundusstack/testing";

/** A running gateway container (`startGateway`), reached on the test machine. */
export interface GatewayContainer extends ServiceProcess {
  /** Port of its Prometheus endpoint, when its configuration opens one. */
  readonly prometheusPort: number;
  /** A URL of the test machine that answers as `url` answers inside the gateway's container, e.g. on its loopback. */
  insideUrl(url: string): string;
}
