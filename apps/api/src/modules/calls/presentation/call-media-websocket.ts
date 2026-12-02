import { WebSocket } from 'ws';
import type { CallMediaBrowserLeg } from '../application/call-media-ingress.js';
import { closeMediaSocket, pcmFrame, pcmSender } from '../call-media-websocket.js';

export function browserMediaLeg(socket: WebSocket): CallMediaBrowserLeg {
  const life = new AbortController();
  const close = (code: 1008 | 1011) => {
    life.abort();
    closeMediaSocket(socket, code);
  };
  socket.once('close', () => {
    life.abort();
  });
  socket.on('error', () => {
    close(1008);
  });
  return {
    signal: life.signal,
    ready: () => {
      if (life.signal.aborted || socket.readyState !== WebSocket.OPEN) return false;
      socket.send('{"type":"ready"}', { binary: false, compress: false });
      return true;
    },
    send: pcmSender(socket),
    receive: (accept) => {
      socket.on('message', (data, binary) => {
        if (life.signal.aborted) return;
        const frame = pcmFrame(data);
        if (!binary || frame === undefined) close(1008);
        else accept(frame);
      });
    },
    close,
  };
}
