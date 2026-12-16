import { useState } from "react";
import type { IStopChoice } from "../interfaces/IStopChoice.ts";
import type { StopTarget } from "../interfaces/StopTarget.ts";
import type { Subject } from "../interfaces/Subject.ts";

/**
 * What the global "stop" entry has chosen, a person at first and nobody yet.
 * @returns The choice and its setters.
 */
export function useStopChoice(): IStopChoice {
  const [scope, setScope] = useState<StopTarget["scope"]>("person");
  const [chosen, setChosen] = useState<string>("");
  const [person, setPerson] = useState<Subject | undefined>(undefined);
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
