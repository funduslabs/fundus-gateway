/** What came of a tool call: the text the tool answered, a refusal of the gateway, or a failure. */
export type IToolAnswer =
  | { readonly kind: "answered"; readonly text: string }
  | { readonly kind: "refused" }
  | { readonly kind: "failed" };
