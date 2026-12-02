import { usePlatform } from "@funduslabs/module-sdk";
import { EmptyState, NavigationIcon } from "@funduslabs/ui";

export interface PlannedAreaProps {
  /** A name of the `@funduslabs/ui` icon set, as in the area's navigation entry. */
  readonly icon: string;
  /** Key of the texts: `pages.<key>.emptyTitle` and `pages.<key>.emptyDescription`. */
  readonly textKey: string;
}

/** The content of an area whose features are still to come. */
export function PlannedArea({ icon, textKey }: PlannedAreaProps) {
  const { i18n } = usePlatform();
  return (
    <EmptyState
      icon={<NavigationIcon name={icon} />}
      title={i18n.t(`pages.${textKey}.emptyTitle`)}
      description={i18n.t(`pages.${textKey}.emptyDescription`)}
    />
  );
}
