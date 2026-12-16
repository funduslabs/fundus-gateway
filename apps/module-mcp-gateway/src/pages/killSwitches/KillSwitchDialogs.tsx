import { isFundusError } from "../../console/isFundusError.ts";
import type { KillSwitch, KillSwitchTrigger } from "@fundusstack/mcp-gateway-sdk";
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
  Spinner,
  Text,
  Textarea,
} from "@fundusstack/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { PrincipalName } from "../../console/PrincipalName.tsx";
import { type Subject, SubjectPicker } from "../../console/SubjectPicker.tsx";
import { refetchAccess, stopPermission } from "../access/accessData.ts";
import { useAllServers, useSelectableTools } from "../virtualServers/useServerDirectory.ts";
import { useI18n } from "../../console/i18n.tsx";

/** Texts of `pages.killSwitches.stop` and `pages.killSwitches.release`. */
const STOP = "pages.killSwitches.stop";
const RELEASE = "pages.killSwitches.release";

/** The longest reason the gateway keeps (`KillSwitchReason`). */
const MAX_REASON = 1000;

/** What a kill switch stops: a server, a tool or a person, with how the console names it. */
export type StopTarget =
  | { readonly scope: "server"; readonly serverId: string; readonly name: string }
  | { readonly scope: "tool"; readonly toolId: string; readonly name: string }
  | {
      readonly scope: "person";
      readonly person: { readonly type: "user" | "service_account"; readonly id: string };
    };

/** The trigger of a target with a reason. */
function triggerOf(target: StopTarget, reason: string): KillSwitchTrigger {
  if (target.scope === "server") return { serverId: target.serverId, reason };
  if (target.scope === "tool") return { toolId: target.toolId, reason };
  return { person: target.person, reason };
}

/** The name of a target in a sentence. */
function TargetName({ target }: { readonly target: StopTarget }) {
  return target.scope === "person" ? <PrincipalName principal={target.person} /> : <>{target.name}</>;
}

/** The message of a refused trigger, naming the next step. */
function triggerRefusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "kill_switch_exists") return `${STOP}.errorExists`;
  if (isFundusError(error) && error.code === "subject_not_found") return `${STOP}.errorSubject`;
  if (isFundusError(error) && error.code === "gateway_not_provisioned") return `${STOP}.errorNoGateway`;
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${STOP}.errorNotApplied`;
  if (isFundusError(error) && error.status === 404) return `${STOP}.errorForbidden`;
  return `${STOP}.errorUnknown`;
}

/** The reason field of a stop or release; required, so it is only empty until the form is submitted. */
function ReasonField({
  label,
  description,
  value,
  onChange,
  submitted,
}: {
  readonly label: string;
  readonly description: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly submitted: boolean;
}) {
  const i18n = useI18n();
  return (
    <Field
      label={label}
      description={description}
      error={submitted && value.trim() === "" ? i18n.t(`${STOP}.reasonRequired`) : undefined}
      required
    >
      <Textarea value={value} maxLength={MAX_REASON} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

/**
 * Triggers a kill switch with a reason (`mcp-gateway.use_kill_switch`):
 * answers once the next request is refused on every instance. The request
 * names an `Idempotency-Key`, so a retry stops once.
 */
function useTrigger(onDone: () => void) {
  const i18n = useI18n();
  const { notifications } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const keys = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: (trigger: KillSwitchTrigger) => {
      const payload = JSON.stringify(trigger);
      const idempotencyKey = keys.current.get(payload) ?? crypto.randomUUID();
      keys.current.set(payload, idempotencyKey);
      return client.killSwitches.create(trigger, { idempotencyKey });
    },
    onSuccess: async () => {
      // A retry of a failed request repeats its key; the next request after a success is a new one.
      keys.current.clear();
      onDone();
      notifications.toast({ title: i18n.t(`${STOP}.stopped`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    // A kill switch held up in the outbox stops already: show it as it stands.
    onError: () => void refetchAccess(queryClient, scope),
  });
}

export interface StopButtonProps {
  readonly target: StopTarget;
  /** The kill switch that stops the target now; then the button lifts it instead. */
  readonly inEffect?: KillSwitch | undefined;
}

/**
 * The kill switch of one server, tool or person: "Stop" with a required
 * reason, or "Lift the stop" while one is in effect. Only people holding
 * `mcp-gateway.use_kill_switch` see it; the service enforces it.
 */
export function StopButton({ target, inEffect }: StopButtonProps) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const trigger = useTrigger(() => setOpen(false));
  if (!granted.has(stopPermission)) return null;
  if (inEffect !== undefined)
    return <ReleaseButton killSwitch={inEffect} name={<TargetName target={target} />} />;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (reason.trim() === "") return;
    trigger.mutate(triggerOf(target, reason.trim()));
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (trigger.isPending) return;
        trigger.reset();
        setReason("");
        setSubmitted(false);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="danger">{i18n.t(`${STOP}.open_${target.scope}`)}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${STOP}.close`)}>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {i18n.t(
                `${STOP}.title_${target.scope}`,
                target.scope === "person" ? {} : { name: target.name },
              )}
            </DialogTitle>
            <DialogDescription>{i18n.t(`${STOP}.effect_${target.scope}`)}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {target.scope === "person" ? (
              <Text>
                {i18n.t(`${STOP}.scope_person`)}: <TargetName target={target} />
              </Text>
            ) : null}
            <ReasonField
              label={i18n.t(`${STOP}.reason`)}
              description={i18n.t(`${STOP}.reasonDescription`)}
              value={reason}
              onChange={setReason}
              submitted={submitted}
            />
            {trigger.isError ? (
              <Alert tone="danger" role="alert" title={i18n.t(`${STOP}.failedTitle`)}>
                {i18n.t(triggerRefusalKeyOf(trigger.error))}
              </Alert>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" disabled={trigger.isPending} onClick={() => setOpen(false)}>
              {i18n.t(`${STOP}.cancel`)}
            </Button>
            <Button type="submit" variant="danger" isLoading={trigger.isPending}>
              {i18n.t(`${STOP}.confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The global "stop" entry: picks a server, a tool or a person and stops it
 * with a reason. Servers and tools are offered while they are approved;
 * persons are users and service accounts of the organisation.
 */
export function StopAnythingButton() {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<StopTarget["scope"]>("person");
  const [chosen, setChosen] = useState<string>("");
  const [person, setPerson] = useState<Subject | undefined>(undefined);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const trigger = useTrigger(() => setOpen(false));
  if (!granted.has(stopPermission)) return null;
  const target: KillSwitchTrigger | undefined =
    scope === "person"
      ? person === undefined || person.type === "team"
        ? undefined
        : { person: { type: person.type, id: person.id }, reason: reason.trim() }
      : chosen === ""
        ? undefined
        : scope === "server"
          ? { serverId: chosen, reason: reason.trim() }
          : { toolId: chosen, reason: reason.trim() };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (target === undefined || reason.trim() === "") return;
    trigger.mutate(target);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (trigger.isPending) return;
        trigger.reset();
        setScope("person");
        setChosen("");
        setPerson(undefined);
        setReason("");
        setSubmitted(false);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="danger">{i18n.t(`${STOP}.openAny`)}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${STOP}.close`)}>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{i18n.t(`${STOP}.anyTitle`)}</DialogTitle>
            <DialogDescription>{i18n.t(`${STOP}.anyDescription`)}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Fieldset legend={i18n.t(`${STOP}.scope`)} aria-label={i18n.t(`${STOP}.scope`)}>
              <RadioGroup
                aria-label={i18n.t(`${STOP}.scope`)}
                orientation="horizontal"
                value={scope}
                onValueChange={(value) => {
                  setScope(value as StopTarget["scope"]);
                  // The picker of another scope starts empty: nothing chosen there stays chosen.
                  setChosen("");
                  setPerson(undefined);
                }}
              >
                {(["person", "server", "tool"] as const).map((value) => (
                  <RadioGroupItem key={value} value={value} label={i18n.t(`${STOP}.scope_${value}`)} />
                ))}
              </RadioGroup>
            </Fieldset>
            {scope === "person" ? (
              <SubjectPicker
                legend={i18n.t(`${STOP}.person`)}
                types={["user", "service_account"]}
                value={person}
                onChange={setPerson}
                error={submitted && target === undefined ? i18n.t(`${STOP}.targetRequired`) : undefined}
              />
            ) : (
              <TargetChoice
                scope={scope}
                value={chosen}
                onChange={setChosen}
                error={submitted && target === undefined ? i18n.t(`${STOP}.targetRequired`) : undefined}
              />
            )}
            <Text tone="muted">{i18n.t(`${STOP}.effect_${scope}`)}</Text>
            <ReasonField
              label={i18n.t(`${STOP}.reason`)}
              description={i18n.t(`${STOP}.reasonDescription`)}
              value={reason}
              onChange={setReason}
              submitted={submitted}
            />
            {trigger.isError ? (
              <Alert tone="danger" role="alert" title={i18n.t(`${STOP}.failedTitle`)}>
                {i18n.t(triggerRefusalKeyOf(trigger.error))}
              </Alert>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" disabled={trigger.isPending} onClick={() => setOpen(false)}>
              {i18n.t(`${STOP}.cancel`)}
            </Button>
            <Button type="submit" variant="danger" isLoading={trigger.isPending}>
              {i18n.t(`${STOP}.confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The approved servers, or the tools of the approved servers, to stop one of. */
function TargetChoice({
  scope,
  value,
  onChange,
  error,
}: {
  readonly scope: "server" | "tool";
  readonly value: string;
  readonly onChange: (id: string) => void;
  readonly error: string | undefined;
}) {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const legend = i18n.t(`${STOP}.choose_${scope}`);
  if (servers.isError || selectable.isError)
    return (
      <Alert tone="danger" role="alert" title={i18n.t(`${STOP}.targetsFailed`)}>
        {i18n.t("pages.servers.loadFailedDescription")}
      </Alert>
    );
  if (servers.isPending || selectable.isPending) return <Spinner label={i18n.t(`${STOP}.targetsLoading`)} />;
  const options =
    scope === "server"
      ? (servers.data ?? [])
          .filter((server) => server.status === "approved")
          .map((server) => ({ id: server.id, label: server.name, description: <Code>{server.prefix}</Code> }))
      : selectable.servers.flatMap(({ server, tools }) =>
          tools
            .filter((tool) => tool.status === "approved")
            .map((tool) => ({
              id: tool.id,
              label: <Code>{tool.exposedName}</Code>,
              description: server.name,
            })),
        );
  return (
    <Fieldset legend={legend} aria-label={legend} error={error}>
      {options.length === 0 ? (
        <Text tone="muted">{i18n.t(`${STOP}.noTargets_${scope}`)}</Text>
      ) : (
        <RadioGroup aria-label={legend} value={value} onValueChange={onChange}>
          {options.map((option) => (
            <RadioGroupItem
              key={option.id}
              value={option.id}
              label={option.label}
              description={option.description}
            />
          ))}
        </RadioGroup>
      )}
    </Fieldset>
  );
}

/** The message of a refused release, naming the next step. */
function releaseRefusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "kill_switch_released") return `${RELEASE}.errorReleased`;
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${RELEASE}.errorNotApplied`;
  if (isFundusError(error) && error.status === 404) return `${RELEASE}.errorForbidden`;
  return `${RELEASE}.errorUnknown`;
}

/**
 * Lifts a kill switch with a required reason; it stops its target until
 * the gateway confirmed the release everywhere. A kill switch left
 * `releasing` is released again from here.
 */
export function ReleaseButton({
  killSwitch,
  name,
}: {
  readonly killSwitch: KillSwitch;
  readonly name: ReactNode;
}) {
  const i18n = useI18n();
  const { notifications, permissions: granted } = usePlatform();
  const { client, ...scope } = useMcpGatewayClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const release = useMutation({
    mutationFn: () => client.killSwitches.release(killSwitch.id, reason.trim()),
    onSuccess: async () => {
      setOpen(false);
      notifications.toast({ title: i18n.t(`${RELEASE}.released`), tone: "success" });
      await refetchAccess(queryClient, scope);
    },
    onError: () => void refetchAccess(queryClient, scope),
  });
  if (!granted.has(stopPermission) || killSwitch.status === "released") return null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (reason.trim() === "") return;
    release.mutate();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (release.isPending) return;
        release.reset();
        setReason("");
        setSubmitted(false);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          {i18n.t(killSwitch.status === "releasing" ? `${RELEASE}.openAgain` : `${RELEASE}.open`)}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={i18n.t(`${STOP}.close`)}>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{i18n.t(`${RELEASE}.title`)}</DialogTitle>
            <DialogDescription>
              {i18n.t(`${RELEASE}.description`, { reason: killSwitch.reason })}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Text>{name}</Text>
            <ReasonField
              label={i18n.t(`${RELEASE}.reason`)}
              description={i18n.t(`${RELEASE}.reasonDescription`)}
              value={reason}
              onChange={setReason}
              submitted={submitted}
            />
            {release.isError ? (
              <Alert tone="danger" role="alert" title={i18n.t(`${RELEASE}.failedTitle`)}>
                {i18n.t(releaseRefusalKeyOf(release.error))}
              </Alert>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" disabled={release.isPending} onClick={() => setOpen(false)}>
              {i18n.t(`${STOP}.cancel`)}
            </Button>
            <Button type="submit" variant="primary" isLoading={release.isPending}>
              {i18n.t(`${RELEASE}.confirm`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
