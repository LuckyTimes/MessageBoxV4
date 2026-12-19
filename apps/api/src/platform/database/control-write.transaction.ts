import { DomainError } from '#shared/domain/domain-error';
import { CommitUnknownError, DatabaseUnavailableError } from './transaction-runner.js';
import { Checkout, DatabasePool, isDefiniteCommitRejection } from './transaction.js';

/** Internal executor; only fixed, pinned operation adapters receive its checkout. */
export async function executeControlWrite<T>(
  pool: DatabasePool,
  budgetMs: number,
  requestedSignal: AbortSignal | undefined,
  operation: (checkout: Checkout) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const signal = requestedSignal
    ? AbortSignal.any([requestedSignal, controller.signal])
    : controller.signal;
  let checkout: Checkout | undefined;
  const abort = (): void => {
    if (checkout) pool.discard(checkout);
  };
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => {
    controller.abort();
  }, budgetMs);
  try {
    checkout = await pool.checkout(signal);
    await pool.verify(checkout);
    const active = checkout;
    return await pool.withContext(active, () =>
      writeTransaction(active, budgetMs, signal, operation),
    );
  } finally {
    if (checkout) await clean(pool, checkout);
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
async function writeTransaction<T>(
  checkout: Checkout,
  budgetMs: number,
  signal: AbortSignal,
  operation: (checkout: Checkout) => Promise<T>,
): Promise<T> {
  let committing = false;
  try {
    await checkout.client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    await checkout.client.query(
      "SELECT set_config('statement_timeout',$1,true),set_config('lock_timeout',$1,true)",
      [String(budgetMs)],
    );
    const result = await operation(checkout);
    if (signal.aborted) throw new DatabaseUnavailableError();
    checkout.assertActive();
    committing = true;
    const commit = await checkout.client.query('COMMIT');
    committing = false;
    if (commit.command !== 'COMMIT') throw new DatabaseUnavailableError();
    return result;
  } catch (error) {
    if (committing && !isDefiniteCommitRejection(error)) throw new CommitUnknownError();
    if (error instanceof DomainError) throw error;
    throw new DatabaseUnavailableError();
  }
}
async function clean(pool: DatabasePool, checkout: Checkout): Promise<void> {
  const timer = setTimeout(() => {
    pool.discard(checkout);
  }, 1000);
  try {
    if (checkout.client.getTransactionStatus() !== 'I') await checkout.client.query('ROLLBACK');
    await pool.release(checkout);
  } catch {
    pool.discard(checkout);
  } finally {
    clearTimeout(timer);
  }
}
