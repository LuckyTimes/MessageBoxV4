import type { ChildProcess } from 'node:child_process';
export type PolicyChildExit = Readonly<{
  code: number | null;
  signal: NodeJS.Signals | null;
  forced: boolean;
}>;
export async function closePolicyHttpChild(
  child: ChildProcess | undefined,
): Promise<PolicyChildExit | null> {
  if (!child) return null;
  let receipt: PolicyChildExit;
  if (child.exitCode === null && child.signalCode === null) {
    receipt = await new Promise((resolve, reject) => {
      let forced = false;
      const deadline = setTimeout(() => {
        reject(new Error('Policy child close deadline'));
      }, 8000);
      const kill = setTimeout(() => {
        forced = true;
        child.kill('SIGKILL');
      }, 6000);
      child.once('exit', (code, signal) => {
        clearTimeout(deadline);
        clearTimeout(kill);
        resolve({ code, signal, forced });
      });
      child.kill('SIGTERM');
    });
  } else receipt = { code: child.exitCode, signal: child.signalCode, forced: false };
  if (receipt.code !== 0 || receipt.signal !== null || receipt.forced)
    throw new Error('Policy child did not close cleanly');
  return receipt;
}
