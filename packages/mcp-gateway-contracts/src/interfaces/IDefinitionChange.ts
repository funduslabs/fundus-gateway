/** What happened to a pinned definition, as `data` of a `definition_changed` event carries it. */
export interface IDefinitionChange {
  /** `added`, `changed` or `removed`. */
  readonly change: string;
  /** SHA-256 of the definition, lowercase hex; absent for a removed one. */
  readonly definitionHash?: string | undefined;
}
