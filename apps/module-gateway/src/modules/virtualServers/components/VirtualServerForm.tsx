import { Button } from "@fundusstack/module-sdk/components";
import { Link } from "@tanstack/react-router";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useVirtualServerForm } from "../hooks/useVirtualServerForm.ts";
import type { IVirtualServerFormProps } from "../interfaces/IVirtualServerFormProps.ts";
import { VirtualServerFormDetails } from "./VirtualServerFormDetails.tsx";
import { VirtualServerFormNames } from "./VirtualServerFormNames.tsx";
import { VirtualServerFormSaveError } from "./VirtualServerFormSaveError.tsx";
import { VirtualServerFormTools } from "./VirtualServerFormTools.tsx";
import type { ReactElement } from "react";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * Creates or changes a virtual server: name, URL name (slug, only when
 * creating: it is immutable), description and the tools of approved
 * servers. Before saving it shows the names clients will see and refuses
 * names that collide, as the service would.
 * @param props The virtual server to change, the save and its state, and where "Cancel" leads.
 * @returns The form.
 */
export function VirtualServerForm(props: IVirtualServerFormProps): ReactElement {
  const i18n = useI18n();
  const form = useVirtualServerForm(props);
  return (
    <form
      ref={form.ref}
      noValidate
      onSubmit={form.submit}
      aria-busy={props.isPending}
      className={STACK_CLASS}
    >
      <VirtualServerFormSaveError form={form} />
      <VirtualServerFormDetails form={form} />
      <VirtualServerFormTools form={form} />
      <VirtualServerFormNames form={form} />
      <div>
        <Button type="submit" variant="primary" isLoading={props.isPending}>
          {i18n.fixed(form.isCreating ? `${FORM}.create` : `${FORM}.save`)}
        </Button>{" "}
        <Button asChild variant="secondary">
          <Link to={props.cancelPath}>{i18n.fixed(`${FORM}.cancel`)}</Link>
        </Button>
      </div>
    </form>
  );
}
