/** Why a virtual server of the catalog cannot be read, and how to try again. */
export interface ICatalogVirtualServerMissingProps {
  /** The error of reading it. */
  readonly error: unknown;
  /** Reads the virtual server again. */
  readonly retry: () => void;
}
