declare module 'lottie-web/build/player/lottie_light_canvas.min.js' {
  import type { LottiePlayer } from 'lottie-web';
  const player: Pick<LottiePlayer, 'loadAnimation'>;
  export { player as default };
}
