import { usePlatform } from "@fundusstack/module-sdk";
import { Fieldset, RadioGroup, RadioGroupItem, Text } from "@fundusstack/module-sdk/components";
import { type ReactElement, useId, useState } from "react";
import { VIEW_DIRECTORY } from "../constants/VIEW_DIRECTORY.ts";
import { useI18n } from "../hooks/useI18n.ts";
import type { ISubjectPickerProps } from "../interfaces/ISubjectPickerProps.ts";
import type { ISubjectType } from "../interfaces/ISubjectType.ts";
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
export function SubjectPicker({ legend, types, value, onChange, error }: ISubjectPickerProps): ReactElement {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const legendId = useId();
  const [type, setType] = useState<ISubjectType>(value?.type ?? types[0] ?? "user");
  const canReadDirectory = permissions.has(VIEW_DIRECTORY);
  const text = (key: string, values?: Readonly<Record<string, string | number>>) =>
    i18n.t(`console.subjectPicker.${key}`, values);
  return (
    <Fieldset legend={<span id={legendId}>{legend}</span>} aria-labelledby={legendId} error={error}>
      {types.length > 1 ? (
        <RadioGroup
          aria-label={text("kind")}
          orientation="horizontal"
          value={type}
          onValueChange={(next) => {
            const chosen = types.find((offered) => offered === next);
            if (chosen !== undefined) setType(chosen);
            onChange(undefined);
          }}
        >
          {types.map((kind) => (
            <RadioGroupItem
              key={kind}
              value={kind}
              label={i18n.fixed(`console.principal.${principalKindOf(kind)}`)}
            />
          ))}
        </RadioGroup>
      ) : null}
      {canReadDirectory ? (
        <DirectorySearch key={type} type={type} value={value} onChange={onChange} />
      ) : (
        <SubjectIdInput key={type} type={type} value={value} onChange={onChange} />
      )}
      {canReadDirectory ? null : <Text tone="muted">{text("noDirectory")}</Text>}
    </Fieldset>
  );
}
