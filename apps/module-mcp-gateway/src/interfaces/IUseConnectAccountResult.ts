/** Where connecting an account stands, and how to start an attempt. */
export interface IUseConnectAccountResult {
  /** Whether this component's attempt waits for the gateway's answer. */
  readonly isPending: boolean;
  /** Whether this component's last attempt failed. */
  readonly isError: boolean;
  /** Why this component's last attempt failed, `null` while it has not. */
  readonly error: Error | null;
  /** Whether any attempt runs, also one started elsewhere; no other attempt starts meanwhile. */
  readonly isBusy: boolean;
  /** Starts an attempt and sends the browser to the target system once the gateway answers. */
  readonly connect: () => void;
}
