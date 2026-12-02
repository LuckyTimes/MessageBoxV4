/** Trusted owner projection input only. This is never authorization or a storage mutation. */
export interface AttachmentEchoCandidate {
  readonly id: string;
  readonly origin: 'local' | 'remote';
  readonly available: boolean;
  readonly provider: 'max' | 'telegram' | 'whatsapp';
  readonly canonicalOutboundId: string | null;
  readonly acceptedProviderMessageId: string | null;
  readonly providerMessageId: string | null;
}
export function projectAttachmentEcho(
  input: readonly AttachmentEchoCandidate[],
): readonly AttachmentEchoCandidate[] {
  if (new Set(input.map((item) => item.id)).size !== input.length) return input;
  const local = input.filter((item) => item.origin === 'local');
  const remote = input.filter((item) => item.origin === 'remote');
  if (local.length !== 1 || remote.length !== 1) return input;
  const own = local[0];
  const echo = remote[0];
  if (!own || !echo || !provenPair(own, echo)) return input;
  return input.filter((item) => item !== echo);
}

function provenPair(own: AttachmentEchoCandidate, echo: AttachmentEchoCandidate): boolean {
  return (
    own.available &&
    own.provider === 'max' &&
    echo.provider === 'max' &&
    Boolean(own.canonicalOutboundId) &&
    Boolean(own.acceptedProviderMessageId) &&
    echo.canonicalOutboundId === own.canonicalOutboundId &&
    echo.providerMessageId === own.acceptedProviderMessageId
  );
}
