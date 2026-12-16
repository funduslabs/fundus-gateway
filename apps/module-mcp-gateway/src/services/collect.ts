/**
 * Every item of an async list, in order.
 * @param items The list.
 * @returns Its items.
 */
export async function collect<Item>(items: AsyncIterable<Item>): Promise<Item[]> {
  const all: Item[] = [];
  for await (const item of items) all.push(item);
  return all;
}
