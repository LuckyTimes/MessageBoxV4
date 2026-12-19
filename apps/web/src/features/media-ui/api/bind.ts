import type { MediaContext } from '..';
type MediaAccess = Pick<MediaContext, 'scope' | 'credentials'> & { scopeRevision?: number };
export type BinaryRequest = MediaAccess & {
  endpoint: string;
  scopeRevision?: number;
  signal: AbortSignal;
};

export function bind(context: MediaAccess, endpoint: string, signal: AbortSignal): BinaryRequest {
  const { scope, credentials, scopeRevision } = context;
  const current = AbortSignal.any([scope.signal, signal]);
  current.throwIfAborted();
  return { endpoint, scope, credentials, scopeRevision, signal: current };
}
