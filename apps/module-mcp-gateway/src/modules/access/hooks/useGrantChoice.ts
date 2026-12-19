import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import { WHOLE_SERVER } from "../constants/WHOLE_SERVER.ts";
import type { IGrantChoice } from "../interfaces/IGrantChoice.ts";
import { useGranteeChoice } from "./useGranteeChoice.ts";

/**
 * What the grant dialog has chosen, nobody yet and the tool chosen at first.
 * @param toolId The tool chosen at first; the whole server when left out.
 * @returns The choices, their setters, and how to clear them.
 */
export function useGrantChoice(toolId: string | undefined): IGrantChoice {
  const grantee = useGranteeChoice();
  const [on, setOn] = useState(toolId ?? WHOLE_SERVER);
  const [access, setAccess] = useState<IPermission["access"]>("tools");
  const clear = () => {
    grantee.clear();
    setOn(toolId ?? WHOLE_SERVER);
    setAccess("tools");
  };
  return { ...grantee, on, setOn, access, setAccess, clear };
}
