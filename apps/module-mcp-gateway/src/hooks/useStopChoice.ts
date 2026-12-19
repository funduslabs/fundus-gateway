import { useState } from "react";
import type { IStopChoice } from "../interfaces/IStopChoice.ts";
import type { IStopTarget } from "../interfaces/IStopTarget.ts";
import type { ISubject } from "../interfaces/ISubject.ts";

/**
 * What the global "stop" entry has chosen, a person at first and nobody yet.
 * @returns The choice and its setters.
 */
export function useStopChoice(): IStopChoice {
  const [scope, setScope] = useState<IStopTarget["scope"]>("person");
  const [chosen, setChosen] = useState<string>("");
  const [person, setPerson] = useState<ISubject | undefined>(undefined);
  return {
    scope,
    chosen,
    person,
    setChosen,
    setPerson,
    changeScope: (next) => {
      setScope(next);
      // The picker of another scope starts empty: nothing chosen there stays chosen.
      setChosen("");
      setPerson(undefined);
    },
  };
}
