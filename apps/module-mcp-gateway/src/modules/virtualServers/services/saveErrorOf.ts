import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import type { VirtualServerSaveError } from "../interfaces/VirtualServerSaveError.ts";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * The key of the message for a failed save, and whether it concerns the slug.
 * @param error The error of the save.
 * @returns The message's key and whether it belongs to the URL name.
 */
export function saveErrorOf(error: unknown): VirtualServerSaveError {
  const code = apiErrorOf(error)?.code;
  if (code === "virtual_server_slug_taken") return { key: `${FORM}.slugTaken`, slug: true };
  if (code === "exposed_name_taken") return { key: `${FORM}.errorExposedNameTaken`, slug: false };
  if (code === "tool_not_selectable") return { key: `${FORM}.errorToolNotSelectable`, slug: false };
  if (apiErrorOf(error)?.status === 412) return { key: `${FORM}.errorChanged`, slug: false };
  return { key: `${FORM}.errorUnknown`, slug: false };
}
