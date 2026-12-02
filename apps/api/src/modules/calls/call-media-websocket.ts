import { WebSocket, type RawData } from 'ws';

export const pcmFrameBytes = 1920;
const maxPendingFrames = 5;

export function pcmFrame(data: RawData): Buffer | undefined {
  return Buffer.isBuffer(data) && data.length === pcmFrameBytes ? data : undefined;
}

export function pcmSender(socket: WebSocket): (frame: Buffer) => boolean {
  let pending = 0;
  return (frame) => {
    if (socket.readyState !== WebSocket.OPEN || pending >= maxPendingFrames) return false;
    pending += 1;
    socket.send(frame, { binary: true, compress: false }, (error) => {
      pending -= 1;
      if (error) socket.terminate();
    });
    return true;
  };
}

export function closeMediaSocket(socket: WebSocket, code: 1008 | 1011): void {
  if (socket.readyState === WebSocket.CLOSED) return;
  socket.close(code);
  const cutoff = setTimeout(() => {
    socket.terminate();
  }, 250).unref();
  socket.once('close', () => {
    clearTimeout(cutoff);
  });
}
