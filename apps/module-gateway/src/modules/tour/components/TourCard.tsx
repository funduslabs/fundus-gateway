import { Card, CardContent, CardFooter, CardHeader } from "@fundusstack/module-sdk/components";
import { type ReactElement, useEffect, useRef } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourCardProps } from "../interfaces/ITourCardProps.ts";

/**
 * The frame of the tour: a card above the page, in the flow of the console,
 * so it covers nothing on any screen. The card of each step is a new one,
 * whose heading takes the focus when the person moved on, so that the page
 * follows from there.
 * @param props The heading, the text and the buttons.
 * @returns The card, a landmark of its own.
 */
export function TourCard({
  title,
  description,
  actions,
  footer,
  shouldFocus,
  children,
}: ITourCardProps): ReactElement {
  const i18n = useI18n();
  const heading = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (shouldFocus) heading.current?.focus();
  }, [shouldFocus]);
  return (
    <section aria-label={i18n.t("tour.label")} className="p-4">
      <Card isNotched>
        <CardHeader
          titleAs="h2"
          title={
            <span ref={heading} tabIndex={-1} className="outline-none">
              {title}
            </span>
          }
          description={description}
          actions={actions}
        />
        <CardContent className="flex flex-col gap-3">{children}</CardContent>
        <CardFooter className="flex-wrap">{footer}</CardFooter>
      </Card>
    </section>
  );
}
