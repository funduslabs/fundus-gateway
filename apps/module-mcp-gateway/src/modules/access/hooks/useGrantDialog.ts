import type { IServer } from "@fundusstack/mcp-gateway-sdk";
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
  const [open, setOpen] = useState(false);
  const choice = useGrantChoice(toolId);
  const grant = useGrantAccess({ serverName: server.name, onGranted: () => setOpen(false) });
  const reset = () => {
    grant.reset();
    choice.clear();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    choice.setSubmitted(true);
    if (choice.subject === undefined) return;
    grant.mutate(grantRequestOf(server.id, choice.subject, choice.includeSubteams, choice.on, choice.access));
  };
  const onOpenChange = (next: boolean) => {
    // While the request runs the dialog stays as it is.
    if (grant.isPending) return;
    reset();
    setOpen(next);
  };
  const cancel = () => {
    reset();
    setOpen(false);
  };
  return { ...choice, open, onOpenChange, cancel, grant, submit };
}
