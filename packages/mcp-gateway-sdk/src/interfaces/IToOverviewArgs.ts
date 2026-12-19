/** What `toOverview` checks of the attributes of one kind of overview document. */
export interface IToOverviewArgs<TOverview> {
  /** The operation that read the document, for the error. */
  readonly operation: string;
  /** The JSON:API type of the document's resource object: `denials-overviews`. */
  readonly type: string;
  /** The attributes that are counts. */
  readonly counts?: readonly (keyof TOverview & string)[];
  /** The attributes that are lists of objects, each with a count of `calls`. */
  readonly lists?: readonly (keyof TOverview & string)[];
  /** The attributes that are objects, or `null` for a part the caller may not read. */
  readonly parts?: readonly (keyof TOverview & string)[];
  /** The attributes that are booleans. */
  readonly flags?: readonly (keyof TOverview & string)[];
}
