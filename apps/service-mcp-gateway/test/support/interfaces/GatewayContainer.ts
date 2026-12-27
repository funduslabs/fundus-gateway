import type { IServiceProcess } from "@fundusstack/testing-sdk/environment";

/** A running gateway container (`startGateway`), reached on the test machine. */
export interface GatewayContainer extends IServiceProcess {
  /** Port of its Prometheus endpoint, when its configuration opens one. */
  readonly prometheusPort: number;
  /** A URL of the test machine that answers as `url` answers inside the gateway's container, e.g. on its loopback. */
  insideUrl(url: string): string;
}
