import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { testMasterKeys } from "../testMasterKeys.ts";

/**
 * Writes the test master keys of `keyIds` as key files into `directory`, as
 * a mounted Kubernetes secret holds them, and returns the path of each by id.
 */
export function writeMasterKeyFiles(directory: string, keyIds: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    keyIds.map((keyId) => {
      const key = testMasterKeys[keyId];
      if (key === undefined) throw new Error(`No test master key "${keyId}".`);
      const file = join(directory, `master-key-${keyId}`);
      writeFileSync(file, `${key}\n`, { mode: 0o600 });
      return [keyId, file];
    }),
  );
}
