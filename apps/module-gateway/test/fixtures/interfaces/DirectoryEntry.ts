/** A user, team or service account of the platform's directory, as the fake platform answers it. */
export interface DirectoryEntry {
  /** The kind of the entry, as the directory's path names it. */
  readonly type: "users" | "teams" | "service-accounts";
  /** The entry's id. */
  readonly id: string;
  /** The entry's attributes, as the platform answers them. */
  readonly attributes: Readonly<Record<string, unknown>>;
}
