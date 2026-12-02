// Query keys live in shared/ so features can invalidate each other's data without importing each other.
export const queryKeys = {
  health: ['health'] as const,
} as const;
