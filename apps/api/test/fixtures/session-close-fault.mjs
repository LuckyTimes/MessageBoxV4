function queryText(value) {
  if (typeof value === 'string') return value;
  return value !== null && typeof value === 'object' && typeof value.text === 'string'
    ? value.text
    : undefined;
}
export async function failAfterSessionClose(hooks, checkout, args, result) {
  if (hooks.arm?.mode !== 'session-close-sql' || hooks.arm.checkout !== checkout) return;
  const statement = queryText(args[0]);
  if (!statement?.toLowerCase().startsWith('update "messaging"."responsibilities" ')) return;
  if (result.rowCount !== 1)
    throw new Error('Actual old responsibility UPDATE did not affect one row');
  hooks.arm.mode = 'session-close-sql-consumed';
  hooks.emit({
    type: 'staged',
    stage: 'actual-previous-session-closed-before-new-insert',
    count: result.rowCount,
  });
  await checkout.client.query('SELECT 1/0');
}
