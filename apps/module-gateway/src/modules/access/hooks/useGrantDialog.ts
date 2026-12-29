import type { IServer } from "@fundusstack/gateway-sdk";
import { useUsageFlow } from "@fundusstack/module-sdk";
import { type FormEvent, useState } from "react";
import type { IGrantDialog } from "../interfaces/IGrantDialog.ts";
import { grantRequestOf } from "../services/grantRequestOf.ts";
import { useGrantAccess } from "./useGrantAccess.ts";
import { useGrantChoice } from "./useGrantChoice.ts";

/**
 * The state of the dialog that grants access to a server or one of its
 * tools, closed and empty at first.
 * @param server The server access is granted on.
 * @param toolId The tool chosen at first; the whole server when left out.
 * @returns Whether it is open, what is chosen, the request, and how to change them.
 */
export function useGrantDialog(server: IServer, toolId: string | undefined): IGrantDialog {
  const [isOpen, setIsOpen] = useState(false);
  const choice = useGrantChoice(toolId);
  const flow = useUsageFlow({ flow: "change_access", isOpen });
  const grant = useGrantAccess({ serverName: server.name, onGranted: () => setIsOpen(false), flow });
  const reset = () => {
    grant.reset();
    choice.clear();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    choice.setIsSubmitted(true);
    if (choice.subject === undefined) return flow.fail();
    grant.mutate(
      grantRequestOf({
        serverId: server.id,
        subject: choice.subject,
        shouldIncludeSubteams: choice.shouldIncludeSubteams,
        on: choice.on,
        access: choice.access,
      }),
    );
  };
  const onOpenChange = (shouldOpen: boolean) => {
    // While the request runs the dialog stays as it is.
    if (grant.isPending) return;
    reset();
    setIsOpen(shouldOpen);
  };
  const cancel = () => {
    reset();
    setIsOpen(false);
  };
  return { ...choice, isOpen, onOpenChange, cancel, grant, submit };
}
