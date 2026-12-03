import { usePlatform } from "@funduslabs/module-sdk";
import { useServiceAccounts, useTeams, useUsers } from "@funduslabs/platform-sdk/react";
import {
  Field,
  Fieldset,
  Input,
  NavigationIcon,
  RadioGroup,
  RadioGroupItem,
  Spinner,
  Text,
} from "@funduslabs/ui";
import { useDeferredValue, useState } from "react";
import { principalKindOf, viewDirectory } from "./PrincipalName.tsx";

/** A user, team or service account of the organisation, as grants and kill switches name them. */
export interface Subject {
  readonly type: SubjectType;
  readonly id: string;
}

/** The kinds of subject a picker offers. */
export type SubjectType = "user" | "team" | "service_account";

/** The id prefix of each kind (`createId` of the platform). */
const idPrefixes = { user: "usr", team: "tea", service_account: "sac" } as const satisfies Record<
  SubjectType,
  string
>;

/** Whether `id` is an id of the platform of kind `type`. */
export function isSubjectId(type: SubjectType, id: string): boolean {
  return new RegExp(`^${idPrefixes[type]}_[0-9a-hjkmnp-tv-z]{26}$`, "u").test(id);
}

/** The directory search needs at least two characters (`filter[search]`). */
const MIN_SEARCH = 2;

/** At most this many matches are offered; the search narrows them. */
const MAX_MATCHES = 20;

export interface SubjectPickerProps {
  /** The legend of the picker. */
  readonly legend: string;
  /** The kinds to choose from, in order; the first is chosen at first. */
  readonly types: readonly SubjectType[];
  /** The chosen subject, `undefined` until one is chosen. */
  readonly value: Subject | undefined;
  readonly onChange: (subject: Subject | undefined) => void;
  /** Shown when the form was submitted without a subject. */
  readonly error?: string | undefined;
}

/**
 * Picks a user, team or service account of the organisation. With
 * `platform.view_directory` the session searches the directory of the
 * platform (`@funduslabs/platform-sdk/react`) by name or email; without it,
 * the directory is closed to it, so it enters the id, which the gateway
 * checks against the organisation.
 */
export function SubjectPicker({ legend, types, value, onChange, error }: SubjectPickerProps) {
  const { i18n, permissions } = usePlatform();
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

/** The id of a subject, typed in by a session that may not read the directory. */
function SubjectIdInput({
  type,
  value,
  onChange,
}: {
  readonly type: SubjectType;
  readonly value: Subject | undefined;
  readonly onChange: (subject: Subject | undefined) => void;
}) {
  const { i18n } = usePlatform();
  const [id, setId] = useState(value?.type === type ? value.id : "");
  const trimmed = id.trim();
  const invalid = trimmed !== "" && !isSubjectId(type, trimmed);
  return (
    <Field
      label={i18n.t(`console.subjectPicker.id_${type}`)}
      description={i18n.t("console.subjectPicker.idDescription", { prefix: idPrefixes[type] })}
      error={invalid ? i18n.t("console.subjectPicker.idInvalid", { prefix: idPrefixes[type] }) : undefined}
    >
      <Input
        value={id}
        spellCheck={false}
        autoComplete="off"
        maxLength={40}
        onChange={(event) => {
          setId(event.target.value);
          const next = event.target.value.trim();
          onChange(isSubjectId(type, next) ? { type, id: next } : undefined);
        }}
      />
    </Field>
  );
}

/** A match of the directory search. */
interface Match {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
}

/** What a search of one kind found: the matches of its first page, or where the search stands. */
interface Matches {
  readonly isError: boolean;
  readonly matches: readonly Match[] | undefined;
}

/** Searches the directory for subjects of one kind and offers the matches. */
function DirectorySearch({
  type,
  value,
  onChange,
}: {
  readonly type: SubjectType;
  readonly value: Subject | undefined;
  readonly onChange: (subject: Subject | undefined) => void;
}) {
  const { i18n } = usePlatform();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  return (
    <>
      <Field
        label={i18n.t(`console.subjectPicker.search_${type}`)}
        description={i18n.t("console.subjectPicker.searchDescription", { count: MIN_SEARCH })}
      >
        <Input
          type="search"
          value={search}
          maxLength={100}
          autoComplete="off"
          onChange={(event) => {
            setSearch(event.target.value);
            // A new search drops the choice, so nobody is chosen who is no longer shown.
            onChange(undefined);
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      {query.length < MIN_SEARCH ? null : type === "user" ? (
        <UserMatches query={query} value={value} onChange={onChange} />
      ) : type === "team" ? (
        <TeamMatches query={query} value={value} onChange={onChange} />
      ) : (
        <ServiceAccountMatches query={query} value={value} onChange={onChange} />
      )}
    </>
  );
}

interface MatchesProps {
  readonly query: string;
  readonly value: Subject | undefined;
  readonly onChange: (subject: Subject | undefined) => void;
}

function UserMatches({ query, ...props }: MatchesProps) {
  const users = useUsers({ filter: { search: query, status: ["active"] }, pageSize: MAX_MATCHES });
  const items = users.data?.pages[0]?.items;
  return (
    <MatchList
      type="user"
      found={{
        isError: users.isError,
        matches: items?.map((user) => ({
          id: user.id,
          label: user.displayName ?? user.email ?? user.id,
          description: user.email,
        })),
      }}
      {...props}
    />
  );
}

function TeamMatches({ query, ...props }: MatchesProps) {
  const teams = useTeams({ filter: { search: query }, pageSize: MAX_MATCHES });
  const items = teams.data?.pages[0]?.items;
  return (
    <MatchList
      type="team"
      found={{
        isError: teams.isError,
        matches: items?.map((team) => ({
          id: team.id,
          label: team.name ?? team.id,
          description: team.description,
        })),
      }}
      {...props}
    />
  );
}

function ServiceAccountMatches({ query, ...props }: MatchesProps) {
  const accounts = useServiceAccounts({
    filter: { search: query, status: ["active"] },
    pageSize: MAX_MATCHES,
  });
  const items = accounts.data?.pages[0]?.items;
  return (
    <MatchList
      type="service_account"
      found={{
        isError: accounts.isError,
        matches: items?.map((account) => ({
          id: account.id,
          label: account.name ?? account.id,
          description: account.description,
        })),
      }}
      {...props}
    />
  );
}

/** The matches of a search to choose one from. */
function MatchList({
  type,
  found,
  value,
  onChange,
}: Omit<MatchesProps, "query"> & { readonly type: SubjectType; readonly found: Matches }) {
  const { i18n } = usePlatform();
  if (found.isError)
    return (
      <Text tone="muted" role="alert">
        {i18n.t("console.subjectPicker.searchFailed")}
      </Text>
    );
  if (found.matches === undefined) return <Spinner label={i18n.t("console.subjectPicker.searching")} />;
  if (found.matches.length === 0)
    return <Text tone="muted">{i18n.t("console.subjectPicker.noMatches")}</Text>;
  return (
    <RadioGroup
      aria-label={i18n.t("console.subjectPicker.matches")}
      value={value?.type === type ? value.id : ""}
      onValueChange={(id) => onChange({ type, id })}
    >
      {found.matches.map((match) => (
        <RadioGroupItem
          key={match.id}
          value={match.id}
          label={match.label}
          {...(match.description ? { description: match.description } : {})}
        />
      ))}
    </RadioGroup>
  );
}
