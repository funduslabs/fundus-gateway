/** An area of the console: one page below `/mcp-gateway` and its sidebar entry. */
export interface IConsoleArea {
  /** The `id` of its navigation entry in the manifest. */
  readonly id: string;
  /** Path below `/mcp-gateway`, as in the manifest's navigation. */
  readonly path: string;
  /** Tenant-wide permission the area needs besides `mcp-gateway.use`; absent: none. */
  readonly permission?: string;
}
