/** The key ring of people's tokens in the tests (`connections.encryptionKeys`): one fixed key, never used elsewhere. */
export const testConnectionKeys = {
  active: "k1",
  keys: { k1: Buffer.alloc(32, 7).toString("base64") },
};
