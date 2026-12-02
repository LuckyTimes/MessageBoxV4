const viewer = document.querySelector('#viewer');
const state = document.querySelector('#state');
const created = document.querySelector('#created');
const revoked = document.querySelector('#revoked');
const aborted = document.querySelector('#aborted');
if (!(viewer instanceof HTMLDivElement) || !state || !created || !revoked || !aborted)
  throw new Error('Missing media fixture elements');
const surface = { viewer, state, created, revoked, aborted };
let epoch = 0;
let request: AbortController | undefined;
let objectUrl: string | undefined;
let createdCount = 0;
let revokedCount = 0;
let abortedCount = 0;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function stop(): void {
  const media = surface.viewer.querySelector('video,audio');
  if (media instanceof HTMLMediaElement) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
    revokedCount++;
  }
  surface.revoked.textContent = String(revokedCount);
  surface.viewer.replaceChildren();
}
function retire(): void {
  epoch++;
  if (request) {
    request.abort();
    request = undefined;
    abortedCount++;
  }
  surface.aborted.textContent = String(abortedCount);
  stop();
  surface.state.textContent = 'retired';
}
function visibility(): void {
  const media = surface.viewer.querySelector('video,audio');
  if (
    media instanceof HTMLMediaElement &&
    (motion.matches ||
      document.hidden ||
      surface.viewer.hidden ||
      surface.viewer.getBoundingClientRect().height === 0)
  )
    media.pause();
}
function install(blob: Blob, mime: string): void {
  stop();
  if (mime === 'application/x-tgsticker' || mime === 'application/x-was') {
    surface.state.textContent =
      blob.size > 1048576 ? 'unsupported:bounded' : 'unsupported:static-fallback';
    surface.viewer.textContent = 'Static sticker fallback';
    return;
  }
  objectUrl = URL.createObjectURL(blob);
  createdCount++;
  surface.created.textContent = String(createdCount);
  const element = mediaElement(mime, objectUrl);
  surface.viewer.append(element);
  surface.state.textContent = 'available';
  visibility();
}
function mediaElement(mime: string, url: string): HTMLElement {
  if (mime === 'image/png') {
    const element = new Image();
    element.src = url;
    element.alt = 'Synthetic image';
    return element;
  }
  if (mime === 'video/webm' || mime === 'audio/ogg') {
    const element = document.createElement(mime === 'video/webm' ? 'video' : 'audio');
    element.controls = true;
    element.autoplay = false;
    element.preload = 'none';
    element.src = url;
    return element;
  }
  const element = document.createElement('a');
  element.href = url;
  element.download = 'synthetic-media';
  element.textContent = 'Download document';
  return element;
}
function receive(signal: AbortSignal, ignore: boolean): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const transport = new XMLHttpRequest();
    transport.open('GET', '/synthetic-delivery');
    transport.responseType = 'blob';
    transport.onload = () => {
      if (transport.status !== 200) {
        reject(new Error(transport.status === 503 ? 'unavailable' : 'failed'));
        return;
      }
      const blob: unknown = transport.response;
      if (!(blob instanceof Blob)) {
        reject(new Error('failed'));
        return;
      }
      resolve(blob);
    };
    transport.onerror = () => {
      reject(new Error('failed'));
    };
    transport.onabort = () => {
      reject(new Error('cancelled'));
    };
    if (!ignore)
      signal.addEventListener(
        'abort',
        () => {
          transport.abort();
        },
        { once: true },
      );
    transport.send();
  });
}
async function load(): Promise<void> {
  retire();
  const captured = epoch;
  request = new AbortController();
  const controller = request;
  const ignore = document.querySelector('#ignore');
  const kind = document.querySelector('#kind');
  if (!(ignore instanceof HTMLInputElement) || !(kind instanceof HTMLSelectElement))
    throw new Error('Missing fixture controls');
  const mime = kind.value;
  surface.state.textContent = 'loading';
  try {
    const blob = await receive(controller.signal, ignore.checked);
    if (captured !== epoch || controller.signal.aborted) return;
    install(blob, mime);
  } catch (error) {
    if (captured === epoch && !controller.signal.aborted)
      surface.state.textContent = error instanceof Error ? error.message : 'failed';
  }
}
document.querySelector('#load')?.addEventListener('click', () => {
  void load();
});
for (const id of ['switch', 'logout', 'revoke', 'unmount', 'navigation'])
  document.querySelector('#' + id)?.addEventListener('click', retire);
document.addEventListener('visibilitychange', visibility);
motion.addEventListener('change', visibility);
new MutationObserver(visibility).observe(surface.viewer, { attributes: true });
window.addEventListener('pagehide', retire);
