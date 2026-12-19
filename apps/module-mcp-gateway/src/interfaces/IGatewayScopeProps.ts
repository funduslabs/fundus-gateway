import type { ReactNode } from "react";

/** The content that reads the gateway and the platform. */
export interface IGatewayScopeProps {
  /** The page's content, rendered inside both clients' providers. */
  readonly children?: ReactNode;
}
