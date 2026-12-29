import { Alert, Spinner, Text } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IVirtualServerFormToolsProps } from "../interfaces/IVirtualServerFormToolsProps.ts";
import { ToolPicker } from "./ToolPicker.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * The tools of the virtual server form: how many are selected, what is
 * wrong with them, and the picker once the tools of approved servers are read.
 * @param props The form.
 * @returns The section with the picker.
 */
export function VirtualServerFormTools({ form }: IVirtualServerFormToolsProps): ReactElement {
  const i18n = useI18n();
  const { tools, errors, shown } = form;
  return (
    <ConsoleSection
      title={i18n.fixed(`${FORM}.toolsTitle`)}
      description={i18n.fixed(`${FORM}.toolsDescription`)}
      actions={
        <output>
          <Text as="span" tone="muted">
            {i18n.t(`${FORM}.selectedCount`, { count: tools.toolIds.length })}
          </Text>
        </output>
      }
    >
      {shown(errors.tools) === undefined ? null : (
        <Alert tone="danger" role="alert" tabIndex={-1} data-form-error>
          {errors.tools}
        </Alert>
      )}
      <VirtualServerFormToolsPicker form={form} />
    </ConsoleSection>
  );
}

/** The picker, or why it cannot be shown yet. */
function VirtualServerFormToolsPicker({ form }: IVirtualServerFormToolsProps) {
  const i18n = useI18n();
  const { tools } = form;
  if (tools.isError) {
    return (
      <Alert tone="danger" role="alert" title={i18n.fixed(`${FORM}.toolsLoadFailedTitle`)}>
        {i18n.fixed(`${FORM}.toolsLoadFailedDescription`)}
      </Alert>
    );
  }
  if (tools.isLoading) return <Spinner label={i18n.t(`${FORM}.toolsLoading`)} />;
  return (
    <ToolPicker
      servers={tools.servers}
      unavailable={tools.unavailable}
      selected={new Set(tools.toolIds)}
      onToggle={tools.toggle}
    />
  );
}
