import { useCallback, useLayoutEffect, useRef } from 'react';
import type { JSX } from 'react';
import type { AnimationItem } from 'lottie-web';
import type { VerifiedAnimation } from '../api/sticker';
import styles from './View.module.css';

function watchAccess(animation: VerifiedAnimation, signal: AbortSignal, reject: () => void): void {
  let checking = false;
  async function check() {
    if (checking || signal.aborted) return;
    checking = true;
    try {
      if (!(await animation.revalidate(AbortSignal.any([signal, AbortSignal.timeout(5000)]))))
        reject();
    } catch {
      reject();
    } finally {
      checking = false;
    }
  }
  const verify = () => {
    void check();
  };
  const timer = window.setInterval(verify, 3000);
  window.addEventListener('focus', verify, { signal });
  signal.addEventListener(
    'abort',
    () => {
      window.clearInterval(timer);
    },
    { once: true },
  );
}

function showAnimation(
  host: HTMLDivElement,
  data: object,
  signal: AbortSignal,
  reject: () => void,
): void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let player: AnimationItem | undefined;
  let visible = true;
  function update() {
    if (!player || signal.aborted) return;
    if (motion.matches) player.goToAndStop(0, true);
    else if (document.hidden || !visible) player.pause();
    else player.play();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting === true;
    update();
  });
  observer.observe(host);
  document.addEventListener('visibilitychange', update, { signal });
  motion.addEventListener('change', update, { signal });
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect();
      player?.destroy();
      host.replaceChildren();
    },
    { once: true },
  );
  void import('lottie-web/build/player/lottie_light_canvas.min.js')
    .then(({ default: lottie }) => {
      if (signal.aborted) return;
      player = lottie.loadAnimation({
        container: host,
        renderer: 'canvas',
        animationData: structuredClone(data),
        autoplay: false,
        loop: true,
        rendererSettings: { dpr: 1 },
      });
      player.addEventListener('DOMLoaded', update);
      player.addEventListener('data_failed', reject);
      player.addEventListener('error', reject);
      update();
    })
    .catch(reject);
}

export function VectorSticker({
  animation,
  failed,
}: {
  animation: VerifiedAnimation;
  failed?: () => void;
}): JSX.Element {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = container.current;
    if (!host) return;
    if (animation.signal.aborted) {
      failed?.();
      return;
    }
    const owner = new AbortController();
    const signal = AbortSignal.any([animation.signal, owner.signal]);
    function reject() {
      if (signal.aborted) return;
      owner.abort();
      failed?.();
    }
    animation.signal.addEventListener(
      'abort',
      () => {
        failed?.();
      },
      { once: true, signal: owner.signal },
    );
    watchAccess(animation, signal, reject);
    showAnimation(host, animation.data, signal, reject);
    return () => {
      owner.abort();
    };
  }, [animation, failed]);
  return <div ref={container} className={styles['vectorSticker']} role="img" aria-label="Стикер" />;
}

export function StickerFrame({ blob, failed }: { blob: Blob; failed?: () => void }): JSX.Element {
  const ref = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      const renderer = canvas?.getContext('bitmaprenderer');
      if (!canvas) return undefined;
      if (!renderer || typeof createImageBitmap !== 'function') {
        failed?.();
        return undefined;
      }
      let active = true;
      void createImageBitmap(blob)
        .then((frame) => {
          if (!active) {
            frame.close();
            return;
          }
          canvas.width = frame.width;
          canvas.height = frame.height;
          renderer.transferFromImageBitmap(frame);
        })
        .catch(() => {
          if (active) failed?.();
        });
      return () => {
        active = false;
      };
    },
    [blob, failed],
  );
  return <canvas ref={ref} className={styles['visual']} role="img" aria-label="Стикер" />;
}
