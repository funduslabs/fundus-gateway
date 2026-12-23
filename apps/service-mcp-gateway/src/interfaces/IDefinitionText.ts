/** A text of a tool definition a model may read: a string value or the name of a member. */
export interface IDefinitionText {
  /** The JSON Pointer (RFC 6901) of the value, or of the member whose name it is. */
  readonly pointer: string;
  /** The text as the server listed it. */
  readonly text: string;
}
