/** A failed save as the form shows it. */
export interface VirtualServerSaveError {
  /** The key of the message. */
  readonly key: string;
  /** Whether it concerns the URL name, so it is shown at that field. */
  readonly slug: boolean;
}
