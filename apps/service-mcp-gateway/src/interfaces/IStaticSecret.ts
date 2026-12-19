/** A static secret: its value and the tenants that may read it (every tenant when absent). */
export interface IStaticSecret {
  /** The configured value, answered as it is. */
  readonly value: string;
  /** The tenants that may read it; `undefined` lets every tenant read it. */
  readonly tenantIds: readonly string[] | undefined;
}
