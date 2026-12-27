import type { IComboboxOption } from "@fundusstack/module-sdk/components";

/**
 * The options of a filter, with the chosen id kept even when the session cannot read its name.
 * @param items The items the session may read, by id and name.
 * @param chosen The chosen id, if any.
 * @returns The options.
 */
export function auditFilterOptionsOf(
  items: readonly { readonly id: string; readonly name: string }[],
  chosen: string | undefined,
): IComboboxOption[] {
  const options = items.map((item) => ({ value: item.id, label: item.name, keywords: [item.id] }));
  return chosen === undefined || options.some((option) => option.value === chosen)
    ? options
    : [...options, { value: chosen, label: chosen }];
}
