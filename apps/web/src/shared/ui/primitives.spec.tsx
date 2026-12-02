import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Field } from './Field';
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it('blocks busy actions and preserves the accessible label', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const click = vi.fn();
  await act(async () => {
    await Promise.resolve();
    root.render(
      <Button busy onClick={click}>
        Отправить
      </Button>,
    );
  });
  container.querySelector('button')?.click();
  expect(click).not.toHaveBeenCalled();
  expect(container.textContent).toBe('Отправить');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});
it('connects labels and help/error without exposing invalid field values', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => {
    await Promise.resolve();
    root.render(
      <Field label="Имя" help="Подсказка" error="Обязательное поле">
        {(props) => <input {...props} />}
      </Field>,
    );
  });
  const input = container.querySelector('input');
  expect(container.querySelector('label')?.htmlFor).toBe(input?.id);
  expect(input?.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
  expect(input?.getAttribute('aria-invalid')).toBe('true');
  await act(async () => {
    await Promise.resolve();
    root.unmount();
  });
});
