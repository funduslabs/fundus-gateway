import { type IPageSectionProps, PageSection } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../constants/STACK_CLASS.ts";

/**
 * A titled section of a console page, with space between its parts and as
 * much above the line to the next section as below it.
 * @param props The props of the design system's section.
 * @returns The section.
 */
export function ConsoleSection({ children, ...props }: IPageSectionProps): ReactElement {
  return (
    <PageSection className="pb-4" {...props}>
      <div className={STACK_CLASS}>{children}</div>
    </PageSection>
  );
}
