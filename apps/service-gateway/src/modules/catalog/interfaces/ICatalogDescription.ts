/** A catalog description in both languages and where it comes from. */
export interface ICatalogDescription {
  /** The text in English and German; a text of the server stands for both languages. */
  readonly description: { readonly en: string; readonly de: string };
  /** `template` when the catalog template gives the text, `server` when the server or its registration does. */
  readonly descriptionSource: "template" | "server";
}
