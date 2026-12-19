import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IVirtualServerFormErrors } from "../interfaces/IVirtualServerFormErrors.ts";
import type { IVirtualServerFormValues } from "../interfaces/IVirtualServerFormValues.ts";
import { VIRTUAL_SERVER_RULES } from "./VIRTUAL_SERVER_RULES.ts";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * What is wrong with the form's values, checked as the service would.
 * @param values The values, the name trimmed.
 * @param isCreating Whether the form creates the virtual server; only then the URL name can be set.
 * @param goneCount How many picked tools are no longer selectable.
 * @param i18n The console's texts.
 * @returns The problems per field.
 */
export function virtualServerFormErrorsOf(
  values: IVirtualServerFormValues,
  isCreating: boolean,
  goneCount: number,
  i18n: IConsoleI18n,
): IVirtualServerFormErrors {
  const { name, slug, description, toolIds } = values;
  const tooLong = (max: number) => i18n.t(`${FORM}.tooLong`, { max });
  return {
    name:
      name === ""
        ? i18n.t(`${FORM}.nameRequired`)
        : name.length > VIRTUAL_SERVER_RULES.maxNameLength
          ? tooLong(VIRTUAL_SERVER_RULES.maxNameLength)
          : undefined,
    slug:
      isCreating && !VIRTUAL_SERVER_RULES.slugPattern.test(slug) ? i18n.t(`${FORM}.slugInvalid`) : undefined,
    description:
      description.length > VIRTUAL_SERVER_RULES.maxDescriptionLength
        ? tooLong(VIRTUAL_SERVER_RULES.maxDescriptionLength)
        : undefined,
    tools:
      toolIds.length > VIRTUAL_SERVER_RULES.maxTools
        ? i18n.t(`${FORM}.tooManyTools`, { max: VIRTUAL_SERVER_RULES.maxTools })
        : goneCount > 0
          ? i18n.t(`${FORM}.removeGone`)
          : undefined,
  };
}
