import { Field, Input } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import type { ISubjectChoiceProps } from "../interfaces/ISubjectChoiceProps.ts";
import { isSubjectId } from "../services/isSubjectId.ts";

/**
 * The id of a subject, typed in by a session that may not read the directory.
 * @param props The kind of subject, the chosen subject, and what to call when it changes.
 * @returns The id field.
 */
export function SubjectIdInput({ type, value, onChange }: ISubjectChoiceProps): ReactElement {
  const i18n = useI18n();
  const [id, setId] = useState(value?.type === type ? value.id : "");
  const trimmed = id.trim();
  const isInvalid = trimmed !== "" && !isSubjectId(trimmed);
  return (
    <Field
      label={i18n.fixed(`console.subjectPicker.id_${type}`)}
      description={i18n.fixed("console.subjectPicker.idDescription")}
      error={isInvalid ? i18n.fixed("console.subjectPicker.idInvalid") : undefined}
    >
      <Input
        value={id}
        spellCheck={false}
        autoComplete="off"
        maxLength={40}
        onChange={(event) => {
          setId(event.target.value);
          const next = event.target.value.trim();
          onChange(isSubjectId(next) ? { type, id: next } : undefined);
        }}
      />
    </Field>
  );
}
