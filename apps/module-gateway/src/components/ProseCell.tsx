import type { ReactElement, ReactNode } from "react";

/**
 * A table's cell with a sentence or a long name. On a phone, where a table
 * scrolls sideways, it keeps a width at which it takes few lines; without it
 * the other columns press it together until the row is higher than the screen.
 * @param props The content of the cell.
 * @returns The content.
 */
export function ProseCell({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <>
      <div aria-hidden="true" className="min-w-48 md:hidden" />
      {children}
    </>
  );
}
