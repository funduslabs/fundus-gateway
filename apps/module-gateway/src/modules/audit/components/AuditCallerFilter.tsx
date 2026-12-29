import { Field, Input, NavigationIcon } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { PRINCIPAL } from "../../../constants/PRINCIPAL.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditCallerFilterProps } from "../interfaces/IAuditCallerFilterProps.ts";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The caller filter: a pseudonym or a service account id, applied once it is one.
 * @param props The caller filtered by, and what to do when it changes.
 * @returns The field.
 */
export function AuditCallerFilter({ principal, onChange }: IAuditCallerFilterProps): ReactElement {
  const i18n = useI18n();
  const [text, setText] = useState(principal ?? "");
  // A caller set from elsewhere (a record's details, clearing the filters) replaces what was typed.
  const [shown, setShown] = useState(principal);
  if (principal !== shown) {
    setShown(principal);
    if ((principal ?? "") !== text.trim()) setText(principal ?? "");
  }
  const trimmed = text.trim();
  const invalid = trimmed !== "" && !PRINCIPAL.test(trimmed);
  return (
    <Field
      label={i18n.fixed(`${FILTERS}.caller`)}
      description={i18n.fixed(`${FILTERS}.callerDescription`)}
      error={invalid ? i18n.fixed(`${FILTERS}.callerInvalid`) : undefined}
    >
      <Input
        type="search"
        value={text}
        maxLength={68}
        spellCheck={false}
        leading={<NavigationIcon name="search" />}
        onChange={(event) => {
          setText(event.target.value);
          const value = event.target.value.trim();
          if (value === "") onChange(null);
          else if (PRINCIPAL.test(value)) onChange(value);
        }}
      />
    </Field>
  );
}
