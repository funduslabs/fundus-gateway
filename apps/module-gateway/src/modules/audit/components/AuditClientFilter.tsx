import { Field, Input, NavigationIcon } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { CLIENT_LABEL } from "../../../constants/CLIENT_LABEL.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditClientFilterProps } from "../interfaces/IAuditClientFilterProps.ts";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The client filter: a client's label (`Client 2`), applied once it is one.
 * The log never names a client by its id or name, so neither is asked for.
 * @param props The client filtered by, and what to do when it changes.
 * @returns The field.
 */
export function AuditClientFilter({ client, onChange }: IAuditClientFilterProps): ReactElement {
  const i18n = useI18n();
  const [text, setText] = useState(client ?? "");
  // A client set from elsewhere (a record's details, clearing the filters) replaces what was typed.
  const [shown, setShown] = useState(client);
  if (client !== shown) {
    setShown(client);
    if ((client ?? "") !== text.trim()) setText(client ?? "");
  }
  const trimmed = text.trim();
  const invalid = trimmed !== "" && !CLIENT_LABEL.test(trimmed);
  return (
    <Field
      label={i18n.fixed(`${FILTERS}.client`)}
      description={i18n.fixed(`${FILTERS}.clientDescription`)}
      error={invalid ? i18n.fixed(`${FILTERS}.clientInvalid`) : undefined}
    >
      <Input
        type="search"
        value={text}
        maxLength={16}
        spellCheck={false}
        leading={<NavigationIcon name="search" />}
        onChange={(event) => {
          setText(event.target.value);
          const value = event.target.value.trim();
          if (value === "") onChange(null);
          else if (CLIENT_LABEL.test(value)) onChange(value);
        }}
      />
    </Field>
  );
}
