import { focusManager } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * Calls `refresh` whenever the browser window gets the focus back. A call
 * through the gateway is no event, only a change of state is, so the pages
 * that count calls move their range to now when the viewer returns to them
 * instead of waiting for an event.
 * @param refresh Called when the window gets the focus back.
 */
export function useRefreshOnFocus(refresh: () => void): void {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(
    () =>
      focusManager.subscribe((isFocused) => {
        if (isFocused) latest.current();
      }),
    [],
  );
}
