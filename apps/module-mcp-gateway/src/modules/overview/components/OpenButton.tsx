import { Button } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { IOpenButtonProps } from "../interfaces/IOpenButtonProps.ts";
import type { ReactElement } from "react";

/**
 * A button that opens a detail view of the console: the way from an answer to its records.
 * @param props The detail view and the text of the button.
 * @returns The button.
 */
export function OpenButton({ to, search, children }: IOpenButtonProps): ReactElement {
  return (
    <Button asChild variant="secondary">
      <RouterLink to={to} {...(search === undefined ? {} : { search })}>
        {children}
      </RouterLink>
    </Button>
  );
}
