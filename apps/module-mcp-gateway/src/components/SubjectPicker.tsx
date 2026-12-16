import { usePlatform } from "@fundusstack/module-sdk";
import { Fieldset, RadioGroup, RadioGroupItem, Text } from "@fundusstack/ui";
import { useState } from "react";
import { viewDirectory } from "../constants/viewDirectory.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { ISubjectPickerProps } from "../interfaces/ISubjectPickerProps.ts";
import type { SubjectType } from "../interfaces/SubjectType.ts";
import { principalKindOf } from "../services/principalKindOf.ts";
import { DirectorySearch } from "./DirectorySearch.tsx";
import { SubjectIdInput } from "./SubjectIdInput.tsx";

/**
 * Picks a user, team or service account of the organisation. With
 * `platform.view_directory` the session searches the directory of the
 * platform (`@fundusstack/platform-sdk/react`) by name or email; without it,
 * the directory is closed to it, so it enters the id, which the gateway
 * checks against the organisation.
 * @param props The legend, the kinds offered, the chosen subject and its error.
 * @returns The picker.
 */
export function SubjectPicker({ legend, types, value, onChange, error }: ISubjectPickerProps) {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const [type, setType] = useState<SubjectType>(value?.type ?? types[0] ?? "user");
  const directory = permissions.has(viewDirectory);
  const text = (key: string, values?: Readonly<Record<string, string | number>>) =>
    i18n.t(`console.subjectPicker.${key}`, values);
  return (
    <Fieldset legend={legend} aria-label={legend} error={error}>
      {types.length > 1 ? (
        <RadioGroup
          aria-label={text("kind")}
          orientation="horizontal"
          value={type}
          onValueChange={(next) => {
            setType(next as SubjectType);
            onChange(undefined);
          }}
        >
          {types.map((kind) => (
            <RadioGroupItem
              key={kind}
              value={kind}
              label={i18n.t(`console.principal.${principalKindOf(kind)}`)}
            />
          ))}
        </RadioGroup>
      ) : null}
      {directory ? (
        <DirectorySearch key={type} type={type} value={value} onChange={onChange} />
      ) : (
        <SubjectIdInput key={type} type={type} value={value} onChange={onChange} />
      )}
      {directory ? null : <Text tone="muted">{text("noDirectory")}</Text>}
    </Fieldset>
  );
}
