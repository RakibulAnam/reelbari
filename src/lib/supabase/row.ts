type Answer = { data: unknown; error: { message: string; code?: string } | null };
/** codes that mean "there is no such row": no row for .single(), and an id in the address that is no id at all */
const NONE = ["PGRST116", "22P02"];

/**
 * The row of a read, or null when there is none. A read that FAILED (a timeout, a lost connection) throws instead: to
 * take it for "not found" would end a job for good, or tell people their reel is gone, over a moment's trouble.
 */
export async function rowOrNull<A extends Answer>(read: PromiseLike<A>): Promise<NonNullable<A["data"]> | null> {
  const { data, error } = await read;
  if (error && !NONE.includes(error.code ?? "")) throw new Error(`the database did not answer: ${error.message}`);
  return error ? null : ((data ?? null) as NonNullable<A["data"]> | null);
}
