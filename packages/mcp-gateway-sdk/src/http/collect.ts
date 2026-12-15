/** Every item of an async iteration, in order (`Array.fromAsync` for the SDK's ES2023 target). */
export async function collect<TItem>(items: AsyncIterable<TItem>): Promise<TItem[]> {
  const collected: TItem[] = [];
  for await (const item of items) collected.push(item);
  return collected;
}
