import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import type { IVirtualServerFormFields } from "../interfaces/IVirtualServerFormFields.ts";
import { slugFromName } from "../services/slugFromName.ts";

/**
 * The name, URL name and description of the virtual server form; the URL
 * name follows the name until it is edited, and never when changing.
 * @param initial The virtual server to change; without it the form creates one.
 * @returns The fields and their setters.
 */
export function useVirtualServerFormFields(initial: IVirtualServer | undefined): IVirtualServerFormFields {
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(initial !== undefined);
  const [description, setDescription] = useState(initial?.description ?? "");
  return {
    name,
    slug,
    description,
    changeName: (value) => {
      setName(value);
      if (!slugEdited) setSlug(slugFromName(value));
    },
    changeSlug: (value) => {
      setSlugEdited(true);
      setSlug(value);
    },
    changeDescription: setDescription,
  };
}
