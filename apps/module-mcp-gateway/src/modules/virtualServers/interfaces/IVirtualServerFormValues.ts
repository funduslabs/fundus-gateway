/** What the form saves. */
export interface IVirtualServerFormValues {
  /** The name, trimmed. */
  readonly name: string;
  /** The URL name: the last segment of the MCP URL. */
  readonly slug: string;
  /** The description. */
  readonly description: string;
  /** The selected tools, in the order they were picked. */
  readonly toolIds: readonly string[];
}
