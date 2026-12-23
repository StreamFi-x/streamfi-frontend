import { sql } from "@vercel/postgres";
import type { Tx } from "@/lib/postgres-transaction";

/**
 * Legacy `sql.begin` callback API used by the tip-goal modules.
 *
 * `@vercel/postgres` 0.10 no longer declares `begin`, but these call sites (and
 * their tests) still use it. Reading the property at call time preserves the
 * mocked `sql.begin` in tests.
 */
interface SqlWithBegin {
  begin<T>(fn: (tx: Tx["sql"]) => Promise<T>): Promise<T>;
}

export function runTipGoalTransaction<T>(
  fn: (tx: Tx["sql"]) => Promise<T>
): Promise<T> {
  return (sql as unknown as SqlWithBegin).begin(fn);
}
