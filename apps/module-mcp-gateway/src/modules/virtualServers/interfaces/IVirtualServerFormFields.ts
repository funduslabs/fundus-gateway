/** The name, URL name and description the form edits, and how they change. */
export interface IVirtualServerFormFields {
  /** The name as typed. */
  readonly name: string;
  /** The URL name. */
  readonly slug: string;
  /** The description. */
  readonly description: string;
  /** Changes the name, and the proposed URL name while it was not edited. */
  readonly changeName: (value: string) => void;
  /** Changes the URL name; it is no longer proposed from the name. */
  readonly changeSlug: (value: string) => void;
  /** Changes the description. */
  readonly changeDescription: (value: string) => void;
}
