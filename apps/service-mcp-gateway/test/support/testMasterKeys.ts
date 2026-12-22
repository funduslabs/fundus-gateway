/**
 * The master keys of the data keys in the tests (`keyManagement` of
 * type `file`): fixed keys by id, never used elsewhere. A gateway uses `k1`
 * unless a scenario rotates to `k2`.
 */
export const testMasterKeys: Readonly<Record<string, string>> = {
  k1: Buffer.alloc(32, 11).toString("base64"),
  k2: Buffer.alloc(32, 13).toString("base64"),
};
