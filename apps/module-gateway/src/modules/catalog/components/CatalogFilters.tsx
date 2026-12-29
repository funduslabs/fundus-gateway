import { Field, Input, NavigationIcon, Switch } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ICatalogFiltersProps } from "../interfaces/ICatalogFiltersProps.ts";

/** Texts of `pages.catalog`. */
const LIST = "pages.catalog";

/**
 * The search of the catalog and the switch that shows the tools the person cannot use yet.
 * @param props The pages of the catalog whose filters are shown.
 * @returns The search field and the switch.
 */
export function CatalogFilters({ pages }: ICatalogFiltersProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <Field label={i18n.fixed(`${LIST}.search`)} description={i18n.fixed(`${LIST}.searchDescription`)}>
        <Input
          type="search"
          value={pages.search}
          maxLength={100}
          onChange={(event) => pages.changeSearch(event.target.value)}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      <Field
        label={i18n.fixed(`${LIST}.showEverything`)}
        description={i18n.fixed(`${LIST}.showEverythingDescription`)}
        orientation="horizontal"
        controlPlacement="start"
      >
        <Switch checked={pages.isShowingEverything} onCheckedChange={pages.showEverything} />
      </Field>
    </>
  );
}
