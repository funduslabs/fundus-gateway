/** The largest page the gateway answers; lists read whole are read with it. */
export const PAGE_SIZE = 200;

/** Every item of an async list, in order. */
export async function collect<Item>(items: AsyncIterable<Item>): Promise<Item[]> {
  const all: Item[] = [];
  for await (const item of items) all.push(item);
  return all;
}
