import { it, expect } from 'vitest';
import type { AttachmentsFixture } from './media-delivery.js';
import { uploaded } from './media-delivery-matrix.js';
import { DeliveryIntegrationFixture } from './media-delivery-integration.js';

export function registerDeliverySessions(get: () => AttachmentsFixture): void {
  registerScopeDenials(get);
  it.each(['full_iframe', 'dialog_iframe'] as const)(
    'current %s scope permits private range and denies revised mapping',
    async (purpose) => {
      const f = get(),
        value = await uploaded(f),
        base = f.baseFixture;
      base.owner.set(value.context.reference, {
        ...base.owner.state(value.context.reference),
        purpose,
        subjectId: purpose === 'dialog_iframe' ? value.context.subjectId : null,
      });
      const integrated = new DeliveryIntegrationFixture(f, value.context);
      integrated.enable();
      const request = {
        method: 'GET' as const,
        surface: 'content' as const,
        target: {
          subjectId: value.context.subjectId,
          attachmentId: value.row.id,
          expectedGeneration: 0,
          messageId: null,
        },
      };
      const active = await integrated.run((scope, principal) => {
        const input = { request, range: 'bytes=0-2' };
        const pending = integrated.sessions.prepareInScope(scope, principal, input);
        request.target.attachmentId = value.context.messageId;
        input.range = 'bytes=0-0';
        return pending;
      });
      expect(active.request.target.attachmentId).toBe(value.row.id);
      expect(active.content.range.length).toBe(3);
      expect(Uint8Array.from(active.content.content.bytes.slice(0, 3))).toEqual(
        value.bytes.slice(0, 3),
      );
      expect(await integrated.publish(active)).toBe(true);
      expect(Object.isFrozen(active.request.target)).toBe(true);
      expect(Object.isFrozen(active.request)).toBe(true);
      await expect(integrated.publish({ ...active })).rejects.toThrow();
      await integrated.changeMapping();
      await expect(integrated.publish(active)).rejects.toThrow();
      integrated.sessions.close(active);
      await expect(integrated.publish(active)).rejects.toThrow();
    },
    30000,
  );
}
function registerScopeDenials(get: () => AttachmentsFixture): void {
  it('missing media scope and foreign subject deny without a prepared handle', async () => {
    const f = get(),
      value = await uploaded(f);
    const integrated = new DeliveryIntegrationFixture(f, value.context);
    const request = {
      method: 'GET' as const,
      surface: 'content' as const,
      target: {
        subjectId: value.context.subjectId,
        attachmentId: value.row.id,
        expectedGeneration: 0,
        messageId: null,
      },
    };
    await expect(integrated.prepare(request)).rejects.toThrow();
    integrated.enable();
    const other = await f.seed();
    await expect(
      integrated.prepare({ ...request, target: { ...request.target, subjectId: other.subjectId } }),
    ).rejects.toThrow();
  }, 30000);
}
