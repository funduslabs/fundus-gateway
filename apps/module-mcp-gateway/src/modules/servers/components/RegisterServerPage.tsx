import { isFundusError } from "../../../services/isFundusError.ts";
import type { Server, ServerRegistration, Template } from "@fundusstack/mcp-gateway-sdk";
import { mcpGatewayQueryKey, useMcpGatewayClient, useTemplates } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  Field,
  Fieldset,
  Input,
  PageSection,
  RadioGroup,
  RadioGroupItem,
  Spinner,
  Textarea,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { errorPointerOf } from "../../../services/errorPointerOf.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { ServersBreadcrumb } from "./ServersBreadcrumb.tsx";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/** The choice of "how": a template's id, or `manual`. */
const MANUAL = "manual";

/** The credential modes a server given directly may have. */
const credentialModes = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
] as const;

/** A prefix the gateway accepts. */
const PREFIX = /^[a-z][a-z0-9-]{0,19}$/u;

/** A team id of the platform, a UUID. */
const TEAM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** A prefix proposed from a name: lower-case letters, digits and dashes, at most 20. */
function prefixFromName(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replace(/^[^a-z]+/u, "")
    .slice(0, 20)
    .replace(/-+$/u, "");
}

/** `/mcp-gateway/servers/new`: registers a server from a catalog template or given directly. */
export default function RegisterServerPage() {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.servers}
      textKey="servers"
      title={i18n.t(`${REGISTER}.title`)}
      description={i18n.t(`${REGISTER}.description`)}
      breadcrumb={<ServersBreadcrumb current={i18n.t(`${REGISTER}.title`)} />}
    >
      <RegisterServer />
    </ConsolePage>
  );
}

/** The message of a refused registration, naming the next step, and the field it concerns. */
function refusalOf(error: unknown): { readonly key: string; readonly field?: string } {
  if (!isFundusError(error)) return { key: `${REGISTER}.errorUnknown` };
  const pointer = errorPointerOf(error);
  switch (error.code) {
    case "server_prefix_taken":
      return { key: `${REGISTER}.errorPrefixTaken`, field: "prefix" };
    case "server_url_refused":
      return { key: `${REGISTER}.errorUrlRefused`, field: "url" };
    case "discovery_failed":
      return { key: `${REGISTER}.errorDiscoveryFailed`, field: "url" };
    case "upstream_unauthorized":
      return { key: `${REGISTER}.errorUpstreamUnauthorized` };
    case "tool_schema_too_large":
      return { key: `${REGISTER}.errorToolSchemaTooLarge` };
    case "gateway_not_provisioned":
      return { key: `${REGISTER}.errorNotProvisioned` };
    default:
  }
  if (error.status === 400 && pointer.startsWith("/data/attributes/template/variables/"))
    return { key: `${REGISTER}.errorVariable`, field: `variable:${pointer.split("/").at(-1)}` };
  if (error.status === 400) return { key: `${REGISTER}.errorInvalid` };
  if (error.status === 403 || error.status === 404) return { key: `${REGISTER}.errorForbidden` };
  return { key: `${REGISTER}.errorUnknown` };
}

/**
 * Picks how the server is registered (a catalog template, or the details
 * given directly), then the form for it. Saving sends `POST /v1/servers`
 * with an `Idempotency-Key` per set of values and opens the new server,
 * which shows what the discovery found and the next step.
 */
function RegisterServer() {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const path = useConsolePath();
  const templates = useTemplates();
  const [how, setHow] = useState<string | undefined>(undefined);
  // One key per set of values for the life of the form, as for virtual servers: a registration whose
  // answer was lost answers like the first time instead of `server_prefix_taken`.
  const keys = useRef(new Map<string, string>());
  const register = useMutation({
    mutationFn: (registration: ServerRegistration) => {
      const payload = JSON.stringify(registration);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return client.servers.create(registration, { idempotencyKey });
    },
    onSuccess: async (server) => {
      queryClient.setQueryData(mcpGatewayQueryKey(scope, "servers", "get", server.id), server);
      await queryClient.invalidateQueries({ queryKey: mcpGatewayQueryKey(scope, "servers") });
      notifications.toast({
        title: i18n.t(`${REGISTER}.registered`, { name: server.name }),
        tone: "success",
      });
      await navigate({ to: path(consoleAreas.servers, server.id) });
    },
  });
  const template = templates.data?.find((candidate) => candidate.id === how);

  return (
    <>
      <PageSection title={i18n.t(`${REGISTER}.howTitle`)} description={i18n.t(`${REGISTER}.howDescription`)}>
        {templates.isPending ? <Spinner label={i18n.t(`${REGISTER}.templatesLoading`)} /> : null}
        {templates.isError ? (
          <Alert
            tone="warning"
            role="alert"
            title={i18n.t(`${REGISTER}.templatesFailedTitle`)}
            actions={
              <Button variant="secondary" onClick={() => void templates.refetch()}>
                {i18n.t("pages.servers.retry")}
              </Button>
            }
          >
            {i18n.t(`${REGISTER}.templatesFailedDescription`)}
          </Alert>
        ) : null}
        <Fieldset legend={i18n.t(`${REGISTER}.howLegend`)}>
          <RadioGroup
            value={how ?? ""}
            onValueChange={(value) => {
              setHow(value);
              register.reset();
            }}
          >
            {(templates.data ?? []).map((candidate) => (
              <RadioGroupItem
                key={candidate.id}
                value={candidate.id}
                label={i18n.t(`${REGISTER}.templateLabel`, {
                  vendor: candidate.vendor,
                  name: candidate.name,
                })}
                description={`${candidate.description[i18n.language === "de" ? "de" : "en"]} ${i18n.t(
                  `${REGISTER}.credentialHint.${candidate.credentialMode}`,
                )}`}
              />
            ))}
            <RadioGroupItem
              value={MANUAL}
              label={i18n.t(`${REGISTER}.manualLabel`)}
              description={i18n.t(`${REGISTER}.manualDescription`)}
            />
          </RadioGroup>
        </Fieldset>
      </PageSection>
      {how === undefined ? null : (
        <RegistrationForm
          key={how}
          template={template}
          pending={register.isPending}
          error={register.error}
          onSubmit={(registration) => register.mutate(registration)}
          cancelPath={path(consoleAreas.servers)}
        />
      )}
    </>
  );
}

interface RegistrationFormProps {
  /** The template to register from; without it the server is given directly. */
  readonly template: Template | undefined;
  readonly pending: boolean;
  readonly error: unknown;
  readonly onSubmit: (registration: ServerRegistration) => void;
  readonly cancelPath: string;
}

/**
 * The details of the registration: from a template its URL variables, a
 * name and a prefix (both proposed by the template); given directly the
 * name, MCP URL, prefix, description and credential mode. Both need an
 * owner, the session's user or a team.
 */
function RegistrationForm({ template, pending, error, onSubmit, cancelPath }: RegistrationFormProps) {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const [name, setName] = useState(template?.name ?? "");
  const [url, setUrl] = useState("");
  const [prefix, setPrefix] = useState(template?.suggestedPrefix ?? "");
  const [prefixEdited, setPrefixEdited] = useState(template !== undefined);
  const [description, setDescription] = useState("");
  const [credentialMode, setCredentialMode] = useState<Server["credentialMode"]>("none");
  const [ownerType, setOwnerType] = useState<"me" | "team">("me");
  const [teamId, setTeamId] = useState("");
  const [variables, setVariables] = useState<Readonly<Record<string, string>>>({});
  const [submitted, setSubmitted] = useState(false);

  const nameError = submitted && name.trim() === "" ? i18n.t(`${REGISTER}.nameRequired`) : undefined;
  const urlError =
    submitted && template === undefined && !URL.canParse(url.trim())
      ? i18n.t(`${REGISTER}.urlInvalid`)
      : undefined;
  const prefixError = submitted && !PREFIX.test(prefix) ? i18n.t(`${REGISTER}.prefixInvalid`) : undefined;
  const teamError =
    submitted && ownerType === "team" && !TEAM_ID.test(teamId.trim())
      ? i18n.t(`${REGISTER}.teamInvalid`)
      : undefined;
  const variableError = (variable: Template["url"]["variables"][number]) =>
    submitted && (variables[variable.name] ?? "").trim() === ""
      ? i18n.t(`${REGISTER}.variableRequired`)
      : undefined;
  const refusal = error === null || error === undefined ? undefined : refusalOf(error);
  // A refusal of a field the form shows stands at that field; any other above the buttons.
  const fieldShown =
    refusal?.field === "prefix" ||
    (refusal?.field === "url" && template === undefined) ||
    (refusal?.field?.startsWith("variable:") === true &&
      template?.url.variables.some((variable) => refusal.field === `variable:${variable.name}`) === true);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const owner =
      ownerType === "me"
        ? ({ type: "user", id: principal.id } as const)
        : ({ type: "team", id: teamId.trim() } as const);
    const valid =
      name.trim() !== "" &&
      PREFIX.test(prefix) &&
      (ownerType === "me" || TEAM_ID.test(teamId.trim())) &&
      (template === undefined
        ? URL.canParse(url.trim())
        : template.url.variables.every((variable) => (variables[variable.name] ?? "").trim() !== ""));
    if (!valid) return;
    onSubmit(
      template === undefined
        ? {
            name: name.trim(),
            url: url.trim(),
            prefix,
            owner,
            credentialMode,
            ...(description.trim() === "" ? {} : { description: description.trim() }),
          }
        : {
            name: name.trim(),
            prefix,
            owner,
            template: {
              id: template.id,
              variables: Object.fromEntries(
                template.url.variables.map((variable) => [
                  variable.name,
                  (variables[variable.name] ?? "").trim(),
                ]),
              ),
            },
          },
    );
  };

  return (
    <form onSubmit={submit} noValidate aria-label={i18n.t(`${REGISTER}.formLabel`)}>
      <PageSection
        title={
          template === undefined
            ? i18n.t(`${REGISTER}.detailsTitle`)
            : i18n.t(`${REGISTER}.templateTitle`, { name: template.name })
        }
        description={
          template === undefined ? (
            i18n.t(`${REGISTER}.detailsDescription`)
          ) : (
            <Code>{template.url.pattern}</Code>
          )
        }
      >
        {template?.url.variables.map((variable) => (
          <Field
            key={variable.name}
            label={variable.label[i18n.language === "de" ? "de" : "en"]}
            description={i18n.t(`${REGISTER}.variableExample`, { example: variable.example })}
            error={
              variableError(variable) ??
              (refusal?.field === `variable:${variable.name}` ? i18n.t(refusal.key) : undefined)
            }
            required
          >
            <Input
              value={variables[variable.name] ?? ""}
              maxLength={253}
              spellCheck={false}
              onChange={(event) =>
                setVariables((current) => ({ ...current, [variable.name]: event.target.value }))
              }
            />
          </Field>
        ))}
        <Field label={i18n.t(`${REGISTER}.name`)} error={nameError} required>
          <Input
            value={name}
            maxLength={100}
            onChange={(event) => {
              setName(event.target.value);
              if (!prefixEdited) setPrefix(prefixFromName(event.target.value));
            }}
          />
        </Field>
        {template === undefined ? (
          <Field
            label={i18n.t(`${REGISTER}.url`)}
            description={i18n.t(`${REGISTER}.urlDescription`)}
            error={urlError ?? (refusal?.field === "url" ? i18n.t(refusal.key) : undefined)}
            required
          >
            <Input
              type="url"
              value={url}
              maxLength={2048}
              spellCheck={false}
              placeholder="https://mcp.example.com/mcp"
              onChange={(event) => setUrl(event.target.value)}
            />
          </Field>
        ) : null}
        <Field
          label={i18n.t(`${REGISTER}.prefix`)}
          description={i18n.t(`${REGISTER}.prefixDescription`, { prefix: prefix === "" ? "prefix" : prefix })}
          error={prefixError ?? (refusal?.field === "prefix" ? i18n.t(refusal.key) : undefined)}
          required
        >
          <Input
            value={prefix}
            maxLength={20}
            spellCheck={false}
            onChange={(event) => {
              setPrefix(event.target.value);
              setPrefixEdited(true);
            }}
          />
        </Field>
        {template === undefined ? (
          <>
            <Field label={i18n.t(`${REGISTER}.descriptionLabel`)}>
              <Textarea
                value={description}
                maxLength={1000}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <Fieldset legend={i18n.t(`${REGISTER}.credentialMode`)}>
              <RadioGroup
                value={credentialMode}
                onValueChange={(value) => setCredentialMode(value as Server["credentialMode"])}
              >
                {credentialModes.map((mode) => (
                  <RadioGroupItem
                    key={mode}
                    value={mode}
                    label={i18n.t(`pages.servers.credentialMode.${mode}`)}
                    description={i18n.t(`${REGISTER}.credentialModeDescription.${mode}`)}
                  />
                ))}
              </RadioGroup>
            </Fieldset>
          </>
        ) : null}
        <Fieldset legend={i18n.t(`${REGISTER}.owner`)} description={i18n.t(`${REGISTER}.ownerDescription`)}>
          <RadioGroup value={ownerType} onValueChange={(value) => setOwnerType(value as "me" | "team")}>
            <RadioGroupItem value="me" label={i18n.t(`${REGISTER}.ownerMe`)} />
            <RadioGroupItem value="team" label={i18n.t(`${REGISTER}.ownerTeam`)} />
          </RadioGroup>
          {ownerType === "team" ? (
            <Field
              label={i18n.t(`${REGISTER}.teamId`)}
              description={i18n.t(`${REGISTER}.teamIdDescription`)}
              error={teamError}
              required
            >
              <Input
                value={teamId}
                maxLength={36}
                spellCheck={false}
                onChange={(event) => setTeamId(event.target.value)}
              />
            </Field>
          ) : null}
        </Fieldset>
        {refusal === undefined || fieldShown ? null : (
          <Alert tone="danger" role="alert" title={i18n.t(`${REGISTER}.failedTitle`)}>
            {i18n.t(refusal.key)}
          </Alert>
        )}
        <div>
          <Button type="submit" variant="primary" isLoading={pending}>
            {i18n.t(`${REGISTER}.submit`)}
          </Button>{" "}
          <Button asChild variant="secondary">
            <Link to={cancelPath}>{i18n.t(`${REGISTER}.cancel`)}</Link>
          </Button>
        </div>
      </PageSection>
    </form>
  );
}
