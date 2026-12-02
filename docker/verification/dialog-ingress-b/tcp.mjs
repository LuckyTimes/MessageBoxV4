import assert from 'node:assert/strict';
import { connect } from 'node:net';

for (const item of process.argv.slice(1)) {
  const [expected, host, port] = item.split(',');
  const reachable = await new Promise((resolve) => {
    const socket = connect(Number(port), host);
    socket.setTimeout(700, () => socket.destroy());
    socket.once('connect', () => {
      resolve(true);
      socket.destroy();
    });
    socket.once('error', () => resolve(false));
    socket.once('close', () => resolve(false));
  });
  assert.equal(reachable, expected === 'open', item);
  console.log(item);
}
