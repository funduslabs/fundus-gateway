import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { VirtualServerFormErrors } from "../interfaces/VirtualServerFormErrors.ts";
import type { VirtualServerFormValues } from "../interfaces/VirtualServerFormValues.ts";
import { virtualServerRules } from "./virtualServerRules.ts";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * What is wrong with the form's values, checked as the service would.
 * @param values The values, the name trimmed.
 * @param creating Whether the form creates the virtual server; only then the URL name can be set.
 * @param goneCount How many picked tools are no longer selectable.
 * @param i18n The console's texts.
 * @returns The problems per field.
 */
export function virtualServerFormErrorsOf(
  values: VirtualServerFormValues,
  creating: boolean,
  goneCount: number,
  i18n: IConsoleI18n,
): VirtualServerFormErrors {
  const { name, slug, description, toolIds } = values;
  const tooLong = (max: number) => i18n.t(`${FORM}.tooLong`, { max });
  return {
    name:
      name === ""
        ? i18n.t(`${FORM}.nameRequired`)
        : name.length > virtualServerRules.maxNameLength
          ? tooLong(virtualServerRules.maxNameLength)
          : undefined,
    slug: creating && !virtualServerRules.slugPattern.test(slug) ? i18n.t(`${FORM}.slugInvalid`) : undefined,
    description:
      description.length > virtualServerRules.maxDescriptionLength
        ? tooLong(virtualServerRules.maxDescriptionLength)
        : undefined,
    tools:
      toolIds.length > virtualServerRules.maxTools
        ? i18n.t(`${FORM}.tooManyTools`, { max: virtualServerRules.maxTools })
        : goneCount > 0
          ? i18n.t(`${FORM}.removeGone`)
          : undefined,
  };
}
