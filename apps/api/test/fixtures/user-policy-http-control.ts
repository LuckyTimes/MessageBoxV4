import type { ChildProcess } from 'node:child_process';
import type { PolicyEvent, PolicyLogin, AttachmentInput } from './user-policy-http-events.js';
interface PolicyControl {
  readonly child: ChildProcess | undefined;
  readonly events: readonly PolicyEvent[];
  readonly marker: (type: PolicyEvent['type'], count: number) => Promise<PolicyEvent>;
}
export async function sessionImmutable(
  control: PolicyControl,
  s: PolicyLogin,
  subjectId: string,
  clientKey: string,
): Promise<PolicyEvent> {
  const next = control.events.filter((event) => event.type === 'immutable').length + 1;
  control.child?.send({
    type: 'session-immutable',
    cookie: s.cookie,
    csrf: s.csrf,
    subjectId,
    clientKey,
  });
  return control.marker('immutable', next);
}
export async function channelConsent(
  control: PolicyControl,
  s: PolicyLogin,
  input: unknown,
): Promise<PolicyEvent> {
  const next = control.events.filter((event) => event.type === 'channel_consent').length + 1;
  control.child?.send({ type: 'channel-consent', cookie: s.cookie, input });
  return control.marker('channel_consent', next);
}
export async function transferControl(
  control: PolicyControl,
  s: PolicyLogin,
  input: unknown,
): Promise<PolicyEvent> {
  const next = control.events.filter((event) => event.type === 'transfer_control').length + 1;
  control.child?.send({ type: 'transfer-control', cookie: s.cookie, csrf: s.csrf, input });
  return control.marker('transfer_control', next);
}
export async function attachment(
  control: PolicyControl,
  s: PolicyLogin,
  input: AttachmentInput,
): Promise<PolicyEvent> {
  const next = control.events.filter((event) => event.type === 'attachment').length + 1;
  control.child?.send({ type: 'attachment', cookie: s.cookie, input });
  return control.marker('attachment', next);
}
export async function bindingScope(
  control: PolicyControl,
  s: PolicyLogin,
  input: Readonly<{ mode: string; command: unknown }>,
): Promise<PolicyEvent> {
  const next = control.events.filter((event) => event.type === 'binding_scope').length + 1;
  control.child?.send({ type: 'binding-scope', cookie: s.cookie, csrf: s.csrf, ...input });
  return control.marker('binding_scope', next);
}
