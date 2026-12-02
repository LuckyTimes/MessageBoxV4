import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  busy?: boolean;
};
export function Button({
  variant = 'primary',
  busy = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <button
      {...props}
      type={type}
      className={styles['button']}
      data-variant={variant}
      disabled={busy || (disabled ?? false)}
      aria-busy={busy || undefined}
    >
      {children}
    </button>
  );
}
