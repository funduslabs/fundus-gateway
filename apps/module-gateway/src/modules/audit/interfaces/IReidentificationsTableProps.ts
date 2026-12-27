import type { IReidentification } from "@fundusstack/gateway-sdk";

/** The requests of a page of the inbox of re-identifications. */
export interface IReidentificationsTableProps {
  /** The requests. */
  readonly rows: readonly IReidentification[];
  /** Whether the requests are still being read. */
  readonly isLoading: boolean;
}
