import { isFundusError } from "../../../services/isFundusError.ts";
import type { Permission, PermissionGrant, Server, Tool } from "@fundusstack/mcp-gateway-sdk";
import { useMcpGatewayClient } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  Fieldset,
  RadioGroup,
  RadioGroupItem,
  Switch,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { type Subject, SubjectPicker } from "../../../components/SubjectPicker.tsx";
import { refetchAccess } from "../../../hooks/accessData.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** Texts of `pages.access.grant`. */
const GRANT = "pages.access.grant";

/** What a grant on a whole server can give. */
const serverAccesses = [
  "tools",
  "prompts",
  "resources",
  "sampling",
] as const satisfies readonly Permission["access"][];

/** The value of the "on" choice for the whole server; a tool is chosen by its id. */
const WHOLE_SERVER = "server";

/** The message of a refused grant, naming the next step. */
function refusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "permission_exists") return `${GRANT}.errorExists`;
  if (isFundusError(error) && error.code === "subject_not_found") return `${GRANT}.errorSubject`;
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${GRANT}.errorNotApplied`;
  if (isFundusError(error) && error.status === 404) return `${GRANT}.errorForbidden`;
  return `${GRANT}.errorUnknown`;
}

export interface GrantDialogProps {
  readonly server: Server;
  /** The server's tools; only approved ones can be granted one by one. */
  readonly tools: readonly Tool[];
  /** The tool chosen at first; the whole server when left out. */
  readonly toolId?: string | undefined;
}

/**
 * Grants a user, team or service account access to the server or to one of
 * its tools (`mcp-gateway.manage_servers`). A grant on the server's tools
 * covers tools approved later too; a team grant reaches its direct members,
 * with "include subteams" those of its subteams as well. The request names
 * an `Idempotency-Key`, so a retry grants once.
 */
export function GrantDialog({ server, tools, toolId }: GrantDialogProps) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState<Subject | undefined>(undefined);
  const [includeSubteams, setIncludeSubteams] = useState(false);
  const [on, setOn] = useState(toolId ?? WHOLE_SERVER);
  const [access, setAccess] = useState<Permission["access"]>("tools");
  const [submitted, setSubmitted] = useState(false);
  // One key per grant asked for, so a retry of the same grant is answered like the first request.
  const keys = useRef(new Map<string, string>());
  const approved = tools.filter((tool) => tool.status === "approved");
  const grant = useMutation({
    mutationFn: (request: PermissionGrant) => {
      const payload = JSON.stringify(request);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return client.permissions.create(request, { idempotencyKey });
    },
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      setOpen(false);
      notifications.toast({ title: i18n.t(`${GRANT}.granted`, { name: server.name }), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // A grant held up in the outbox (`503`) is stored: show it as it stands.
    onError: () => void refetchAccess(queryClient, scope),
  });
  const reset = () => {
    grant.reset();
    setSubject(undefined);
    setIncludeSubteams(false);
    setOn(toolId ?? WHOLE_SERVER);
    setAccess("tools");
    setSubmitted(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (subject === undefined) return;
    const recipient =
      subject.type === "team"
        ? { type: "team" as const, id: subject.id, includeSubteams }
        : { type: subject.type, id: subject.id };
    grant.mutate(
      on === WHOLE_SERVER
        ? { access, subject: recipient, serverId: server.id }
        : { access: "tools", subject: recipient, toolId: on },
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // While the request runs the dialog stays as it is.
        if (grant.isPending) return;
        reset();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="primary">{i18n.t(`${GRANT}.open`)}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${GRANT}.close`)}>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{i18n.t(`${GRANT}.title`, { name: server.name })}</DialogTitle>
            <DialogDescription>{i18n.t(`${GRANT}.description`)}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <SubjectPicker
              legend={i18n.t(`${GRANT}.subject`)}
              types={["team", "user", "service_account"]}
              value={subject}
              onChange={setSubject}
              error={submitted && subject === undefined ? i18n.t(`${GRANT}.subjectRequired`) : undefined}
            />
            {subject?.type === "team" ? (
              <Field
                label={i18n.t(`${GRANT}.includeSubteams`)}
                description={i18n.t(`${GRANT}.includeSubteamsDescription`)}
                orientation="horizontal"
                controlPlacement="start"
              >
                <Switch checked={includeSubteams} onCheckedChange={setIncludeSubteams} />
              </Field>
            ) : null}
            <Fieldset legend={i18n.t(`${GRANT}.on`)} aria-label={i18n.t(`${GRANT}.on`)}>
              <RadioGroup aria-label={i18n.t(`${GRANT}.on`)} value={on} onValueChange={setOn}>
                <RadioGroupItem
                  value={WHOLE_SERVER}
                  label={i18n.t(`${GRANT}.wholeServer`)}
                  description={i18n.t(`${GRANT}.wholeServerDescription`)}
                />
                {approved.map((tool) => (
                  <RadioGroupItem
                    key={tool.id}
                    value={tool.id}
                    label={<Code>{tool.exposedName}</Code>}
                    {...(tool.description ? { description: tool.description } : {})}
                  />
                ))}
              </RadioGroup>
            </Fieldset>
            {on === WHOLE_SERVER ? (
              <Fieldset legend={i18n.t(`${GRANT}.access`)} aria-label={i18n.t(`${GRANT}.access`)}>
                <RadioGroup
                  aria-label={i18n.t(`${GRANT}.access`)}
                  value={access}
                  onValueChange={(value) => setAccess(value as Permission["access"])}
                >
                  {serverAccesses.map((value) => (
                    <RadioGroupItem
                      key={value}
                      value={value}
                      label={i18n.t(`pages.access.accessKind.${value}`)}
                      description={i18n.t(`pages.access.accessKind.${value}Description`)}
                    />
                  ))}
                </RadioGroup>
              </Fieldset>
            ) : null}
            {grant.isError ? (
              <Alert tone="danger" role="alert" title={i18n.t(`${GRANT}.failedTitle`)}>
                {i18n.t(refusalKeyOf(grant.error))}
              </Alert>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button
              variant="secondary"
              disabled={grant.isPending}
              onClick={() => {
                reset();
                setOpen(false);
              }}
            >
              {i18n.t(`${GRANT}.cancel`)}
            </Button>
            <Button type="submit" variant="primary" isLoading={grant.isPending}>
              {i18n.t(`${GRANT}.confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
