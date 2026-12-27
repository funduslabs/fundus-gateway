/** The person or team whose access the page shows, as the path names them. */
export interface ISubjectAccessPageProps {
  /** The kind from the path: `user`, `team` or `service_account`. */
  readonly subjectType: string;
  /** The id from the path. */
  readonly subjectId: string;
}
