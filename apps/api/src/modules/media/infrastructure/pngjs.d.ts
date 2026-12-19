declare module 'pngjs' {
  export const PNG: {
    sync: {
      read(
        input: Buffer,
        options: { checkCRC: boolean },
      ): { width: number; height: number; data: Buffer };
    };
  };
}
