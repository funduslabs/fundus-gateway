/** A catalog search as the repositories apply it. */
export interface ICatalogSearch {
  /** The `ILIKE` pattern of the search text. */
  readonly pattern: string;
  /**
   * The tools whose template description matches, as
   * `<templateId>\n<upstream name>`: templates are data of the service,
   * not of PostgreSQL, so they are searched before the query.
   */
  readonly templateTools: readonly string[];
}
