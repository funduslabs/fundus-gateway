import { useConnections } from "@fundusstack/gateway-sdk/react";
import { useUsage } from "@fundusstack/module-sdk";
import { useEffect, useRef } from "react";
import type { IConnectionOutcome } from "../interfaces/IConnectionOutcome.ts";
import { connectionActionOf } from "../services/connectionActionOf.ts";

/** Whether the browser came to this page anew, not by loading it again or going back to it. */
function isNewVisit(): boolean {
  return performance
    .getEntriesByType("navigation")
    .every((entry) => !("type" in entry) || entry.type === "navigate");
}

/**
 * Reports once how the connect flow ended (`useConnectAccount` starts it),
 * when the target system sent the browser back to this page. It waits until
 * the connections are read, which gives the console the time to start.
 * @param outcome What the query of the page says.
 */
export function useReportConnection({ isConnected, error }: IConnectionOutcome): void {
  const { reportAction } = useUsage();
  const { isFetched } = useConnections({});
  const isReported = useRef(false);
  useEffect(() => {
    if (!isFetched || isReported.current || !isNewVisit()) return;
    isReported.current = true;
    const action = connectionActionOf({ isConnected, error });
    if (action !== undefined) reportAction(action);
  }, [isFetched, isConnected, error, reportAction]);
}
